import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CaptionRepository } from '@gitroom/nestjs-libraries/database/prisma/captions/caption.repository';
import {
  AiRuleDto,
  CaptionScheduledDto,
  CaptionTextDto,
  GenerateCaptionsDto,
  RefineCaptionDto,
} from '@gitroom/nestjs-libraries/dtos/captions/captions.dto';
import {
  Caption,
  CaptionBrief,
  CaptionPlatform,
  ContentCard,
  ClaudeService,
} from '@gitroom/nestjs-libraries/claude/claude.service';
import {
  ResearchResult,
  ResearchService,
} from '@gitroom/nestjs-libraries/database/prisma/research/research.service';
import { DeepgramService } from '@gitroom/nestjs-libraries/deepgram/deepgram.service';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import {
  CaptionMemoryService,
  editDistance,
} from '@gitroom/nestjs-libraries/database/prisma/captions/caption.memory.service';

type Channel = {
  id: string;
  name: string;
  providerIdentifier: string;
  additionalSettings: string | null;
};

type Rule = {
  text: string;
  provider: string | null;
  field: string | null;
  source: string;
};

// What the writer remembers about the workspace
type Memory = {
  rules: Rule[];
  brandProfile: Record<string, any>;
};

// What the editor needs to place a draft: the limits it was written to and,
// for platforms with a title or tags, which provider setting holds them
export type CaptionLimits = CaptionPlatform & {
  titleSettingsKey?: string;
  tagsSettingsKey?: string;
  aspectRatios?: string[];
  maxVideoSeconds?: number;
  defaultSettings?: Record<string, any>;
  requiredChoice?: { key: string; label: string; function: string };
  postTypes?: { key: string; label: string; options: { value: string; label: string }[] };
  hashtagsInFirstComment?: boolean;
  postingTimes?: string[];
  identifier: string;
};

// the content card as stored with a generation, with the research brief
type ResearchedCard = ContentCard & {
  transcript?: string;
  script?: string;
  research?: ResearchResult | null;
};

const isPublicUrl = (url?: string | null) => !!url && /^https?:\/\//.test(url);

@Injectable()
export class CaptionService {
  constructor(
    private _captionRepository: CaptionRepository,
    private _claudeService: ClaudeService,
    private _deepgramService: DeepgramService,
    private _integrationManager: IntegrationManager,
    private _memoryService: CaptionMemoryService,
    private _researchService: ResearchService
  ) {}

  private async memory(org: string): Promise<Memory> {
    const [rules, brand] = await Promise.all([
      this._captionRepository.getActiveRules(org),
      this._memoryService.getBrandProfile(org),
    ]);
    return { rules, brandProfile: brand.profile };
  }

  async generate(org: string, body: GenerateCaptionsDto) {
    const channels = await this._captionRepository.getIntegrations(
      org,
      body.integrations
    );
    if (!channels.length) {
      throw new BadRequestException('Select at least one connected channel');
    }

    const understood = await this.understand(org, body);
    const [memory, research] = await Promise.all([
      this.memory(org),
      // research is best-effort: the text is written without it if it fails
      // or takes longer than 25 seconds (a web search can be slow)
      Promise.race([
        this._researchService.research(
          org,
          understood,
          body.niche,
          channels.map((p) => p.providerIdentifier)
        ),
        new Promise<null>((resolve) =>
          setTimeout(() => {
            console.log('Caption research skipped: took over 25 seconds');
            resolve(null);
          }, 25000)
        ),
      ]).catch((err) => {
        console.log('Caption research failed', err?.message);
        return null;
      }),
    ]);
    // kept with the generation, so refine and regenerate use it too
    const card = { ...understood, research };

    const written = (
      await Promise.all(
        channels.map(async (channel) => {
          const limits = this.limitsFor(channel);
          if (!limits) {
            return null;
          }
          const caption = await this.write(
            org,
            limits,
            card,
            body,
            memory,
            channel
          );
          return {
            ...caption,
            integrationId: channel.id,
            provider: channel.providerIdentifier,
          };
        })
      )
    ).filter((p): p is NonNullable<typeof p> => !!p);

    const generation = await this._captionRepository.createGeneration(
      org,
      body,
      card,
      written
    );

    return {
      id: generation.id,
      contentCard: card,
      drafts: generation.drafts.map((draft) => ({
        ...draft,
        limits: this.limitsFor(
          channels.find((p) => p.id === draft.integrationId)!
        ),
      })),
    };
  }

  // "Tell AI how to change this": rewrite one channel's text as asked
  async refine(org: string, draftId: string, body: RefineCaptionDto) {
    const { draft, channel, limits, card, brief } = await this.loadDraft(
      org,
      draftId
    );
    const current = this.toCaption(body);
    const memory = await this.memory(org);

    const caption = await this.write(
      org,
      limits,
      card,
      brief,
      memory,
      channel,
      current,
      body.instruction
    );

    const updated = await this._captionRepository.updateDraft(
      draft.id,
      caption
    );
    await this._captionRepository.addSignal(org, draft.id, 'instruction', {
      before: JSON.stringify(current),
      after: JSON.stringify(caption),
      instruction: body.instruction,
    });

    if (body.saveAsRule) {
      await this._captionRepository.createRule(org, {
        text: body.instruction,
        provider: draft.provider,
      });
    }

    return { ...updated, limits };
  }

  // A fresh take on one channel, optionally following instructions typed
  // for this post ("Instructions for all platforms")
  async regenerate(org: string, draftId: string, instruction?: string) {
    const { draft, channel, limits, card, brief } = await this.loadDraft(
      org,
      draftId
    );
    const memory = await this.memory(org);
    const caption = await this.write(
      org,
      limits,
      card,
      instruction ? { ...brief, postInstruction: instruction } : brief,
      memory,
      channel
    );
    const updated = await this._captionRepository.updateDraft(
      draft.id,
      caption
    );
    await this._captionRepository.addSignal(org, draft.id, 'regenerate', {
      before: JSON.stringify(this.toCaption(draft)),
      after: JSON.stringify(caption),
      instruction: instruction || undefined,
    });

    return { ...updated, limits };
  }

  // The text the user scheduled, kept beside the AI's draft so the learning
  // job can tell what they changed
  async saveFinal(org: string, draftId: string, body: CaptionTextDto) {
    const draft = await this._captionRepository.getDraft(org, draftId);
    if (!draft) {
      throw new NotFoundException('Draft not found');
    }
    const before = JSON.stringify(this.toCaption(draft));
    const after = JSON.stringify(this.toCaption(body));
    // logged even when nothing changed: an untouched text is edit distance 0
    await this._captionRepository.addSignal(org, draft.id, 'final', {
      before,
      after,
      distance: editDistance(this.wordsOf(draft), this.wordsOf(body)),
    });
    return { saved: before !== after };
  }

  // The limits of every connected channel, so the content can be checked
  // against them before any text is written
  async limits(org: string) {
    const channels = await this._captionRepository.getIntegrations(org);
    return channels
      .map((channel) => ({
        integrationId: channel.id,
        limits: this.limitsFor(channel),
      }))
      .filter((p) => !!p.limits);
  }

  async markScheduled(org: string, id: string, body: CaptionScheduledDto) {
    if (!(await this._captionRepository.markScheduled(org, id, body))) {
      throw new NotFoundException('Generation not found');
    }
    // learn from what the user changed while it is fresh
    await this._memoryService.requestLearning(org);
    return { saved: true };
  }

  getRules(org: string) {
    return this._captionRepository.getRules(org);
  }

  createRule(org: string, body: AiRuleDto) {
    return this._captionRepository.createRule(org, body);
  }

  setRuleStatus(org: string, id: string, status: string) {
    return this._captionRepository.setRuleStatus(org, id, status);
  }

  deleteRule(org: string, id: string) {
    return this._captionRepository.deleteRule(org, id);
  }

  // What the content says and shows. Transcription and the picture are
  // best-effort: without them the card is written from the brief (and the
  // script, when the creator gave one) alone.
  private async understand(
    org: string,
    body: GenerateCaptionsDto
  ): Promise<ContentCard & { transcript: string; script?: string }> {
    const media = body.mediaId
      ? await this._captionRepository.getMedia(org, body.mediaId)
      : null;
    if (body.mediaId && !media) {
      throw new BadRequestException('Media not found');
    }

    const isVideo = media?.type === 'video';
    const transcript =
      isVideo && isPublicUrl(media?.path)
        ? await this._deepgramService
            .transcribeMixedLanguageUrl(media!.path)
            .catch((err) => {
              console.log('Caption transcription failed', err);
              return '';
            })
        : '';

    const picture = isVideo ? media?.thumbnail : media?.path;
    const imageUrl = isPublicUrl(picture) ? picture! : undefined;

    const card = await this._claudeService
      .buildContentCard(body, transcript, imageUrl)
      .catch(() => this._claudeService.buildContentCard(body, transcript));

    return {
      ...card,
      transcript,
      ...(body.script ? { script: body.script } : {}),
    };
  }

  private async write(
    org: string,
    limits: CaptionLimits,
    card: ContentCard,
    brief: CaptionBrief,
    memory: Memory,
    channel: Channel,
    current?: Caption,
    instruction?: string
  ) {
    // rules the user typed win over learned ones, so they come first
    const forChannel = memory.rules
      .filter((p) => !p.provider || p.provider === channel.providerIdentifier)
      .sort(
        (a, b) => Number(b.source === 'typed') - Number(a.source === 'typed')
      )
      .map((p) => (p.field ? `(${p.field}) ${p.text}` : p.text));
    const examples = await this._memoryService.examplesFor(
      org,
      channel.providerIdentifier,
      brief.niche
    );

    const { research, ...plainCard } = card as ResearchedCard;
    const researchBrief = this._researchService.forWriter(research);
    let caption = this.clean(
      await this._claudeService.writeCaption({
        platform: limits,
        card: plainCard,
        research: researchBrief,
        brief,
        rules: forChannel,
        brandProfile: memory.brandProfile,
        examples,
        current,
        instruction,
      }),
      limits
    );

    const problems = this.problems(caption, limits);
    if (problems.length) {
      caption = this.clean(
        await this._claudeService.writeCaption({
          platform: limits,
          card: plainCard,
          research: researchBrief,
          brief,
          rules: forChannel,
          brandProfile: memory.brandProfile,
          examples,
          current: caption,
          fix: problems.join('; '),
        }),
        limits
      );
    }

    return caption;
  }

  // Limits are only reported back to the writer; hashtags and tags over the
  // limit are cut here, as the order already puts the best ones first
  private clean(caption: Caption, limits: CaptionLimits): Caption {
    const hashtags = [
      ...new Set(
        caption.hashtags
          .map((p) => p.replace(/^#+/, '').replace(/\s+/g, '').trim())
          .filter(Boolean)
      ),
    ].slice(0, limits.maxHashtags ?? 5);

    let total = 0;
    const tags = limits.tagsMaxTotalLength
      ? caption.tags
          .map((p) => p.trim())
          .filter(Boolean)
          .filter((p) => {
            total += p.length + (/\s/.test(p) ? 2 : 0);
            return total <= limits.tagsMaxTotalLength!;
          })
      : [];

    return {
      title: limits.titleMaxLength ? caption.title.trim() : '',
      text: caption.text.trim(),
      hashtags,
      tags,
    };
  }

  private problems(caption: Caption, limits: CaptionLimits) {
    const problems: string[] = [];
    const length = this.postLength(caption);
    if (length > limits.maxLength) {
      problems.push(
        `the text with its hashtags is ${length} characters, the limit is ${limits.maxLength}`
      );
    }
    if (limits.titleMaxLength && !caption.title) {
      problems.push('the title is missing');
    }
    if (limits.titleMaxLength && caption.title.length > limits.titleMaxLength) {
      problems.push(
        `the title is ${caption.title.length} characters, the limit is ${limits.titleMaxLength}`
      );
    }
    return problems;
  }

  // The text as it will be posted: hashtags go on their own line at the end
  private postLength(caption: Caption) {
    const tags = caption.hashtags.map((p) => `#${p}`).join(' ');
    return (caption.text + (tags ? `\n\n${tags}` : '')).length;
  }

  private limitsFor(channel: Channel): CaptionLimits | null {
    let provider;
    try {
      provider = this._integrationManager.getSocialIntegration(
        channel.providerIdentifier
      );
    } catch (err) {
      return null;
    }
    if (!provider) {
      return null;
    }

    let additionalSettings: any[] = [];
    try {
      additionalSettings = JSON.parse(channel.additionalSettings || '[]');
    } catch (err) {
      additionalSettings = [];
    }

    const guidelines = provider.captionGuidelines?.() || {};
    return {
      name: `${provider.name.replace(/\n/g, ' ')} (${channel.name})`,
      maxLength: provider.maxLength(additionalSettings),
      maxHashtags: guidelines.maxHashtags,
      visibleCharacters: guidelines.visibleCharacters,
      titleMaxLength: guidelines.title?.maxLength,
      titleSettingsKey: guidelines.title?.settingsKey,
      tagsMaxTotalLength: guidelines.tags?.maxTotalLength,
      tagsSettingsKey: guidelines.tags?.settingsKey,
      style: guidelines.style,
      aspectRatios: guidelines.format?.aspectRatios,
      maxVideoSeconds: guidelines.format?.maxVideoSeconds,
      defaultSettings: guidelines.defaultSettings,
      requiredChoice: guidelines.requiredChoice,
      postTypes: guidelines.postTypes,
      hashtagsInFirstComment: guidelines.hashtagsInFirstComment,
      postingTimes: guidelines.postingTimes,
      identifier: channel.providerIdentifier,
    };
  }

  private async loadDraft(org: string, draftId: string) {
    const draft = await this._captionRepository.getDraft(org, draftId);
    if (!draft) {
      throw new NotFoundException('Draft not found');
    }
    const [channel] = await this._captionRepository.getIntegrations(org, [
      draft.integrationId,
    ]);
    if (!channel) {
      throw new BadRequestException('This channel is no longer connected');
    }
    const limits = this.limitsFor(channel);
    if (!limits) {
      throw new BadRequestException('This channel is not supported');
    }

    const { contentCard, ...generation } = draft.generation;
    const brief: CaptionBrief = {
      brief: generation.brief,
      niche: generation.niche || undefined,
      tone: generation.tone || undefined,
      language: generation.language || undefined,
      callToAction: generation.callToAction || undefined,
      audience: generation.audience || undefined,
      mustInclude: generation.mustInclude || undefined,
    };

    return {
      draft,
      channel,
      limits,
      card: contentCard as unknown as ContentCard,
      brief,
    };
  }

  private wordsOf(value: {
    title?: string | null;
    text: string;
    hashtags: string[];
  }) {
    return [value.title || '', value.text, value.hashtags.join(' ')].join(' ');
  }

  private toCaption(value: {
    title?: string | null;
    text: string;
    hashtags: string[];
    tags: string[];
  }): Caption {
    return {
      title: value.title || '',
      text: value.text,
      hashtags: value.hashtags,
      tags: value.tags,
    };
  }
}
