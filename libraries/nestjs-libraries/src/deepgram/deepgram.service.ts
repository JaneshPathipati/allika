import { Injectable } from '@nestjs/common';

@Injectable()
export class DeepgramService {
  // For AI captions: plain text of a short video. language=multi follows a
  // speaker who switches languages mid-sentence (Hinglish and the like),
  // where detect_language would force everything into one language.
  // Returns '' when Deepgram is not configured, so captions still work from
  // the brief alone.
  async transcribeMixedLanguageUrl(url: string): Promise<string> {
    if (!process.env.DEEPGRAM_API_KEY) {
      return '';
    }

    const response = await fetch(
      'https://api.deepgram.com/v1/listen?model=nova-3&language=multi&smart_format=true&mip_opt_out=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(2 * 60 * 1000),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Deepgram ${response.status}: ${(await response.text()).slice(0, 500)}`
      );
    }

    const { results } = await response.json();
    return results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
  }
}
