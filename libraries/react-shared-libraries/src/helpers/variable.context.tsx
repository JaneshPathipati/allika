'use client';

import { createContext, FC, ReactNode, useContext, useEffect } from 'react';
interface VariableContextInterface {
  isGeneral: boolean;
  cloudflareUrl: string;
  mainUrl: string;
  frontEndUrl: string;
  storageProvider: 'local' | 'cloudflare';
  backendUrl: string;
  environment: string;
  uploadDirectory: string;
  isSecured: boolean;
  disableImageCompression: boolean;
  disableXAnalytics: boolean;
  language: string;
  mediaProcessing: boolean;
  sentryDsn: string;
  recaptchaSiteKey?: string;
  // Google login shows only when its OAuth client is configured
  googleLoginEnabled?: boolean;
}
const VariableContext = createContext({
  isGeneral: true,
  cloudflareUrl: '',
  mainUrl: '',
  frontEndUrl: '',
  storageProvider: 'local',
  backendUrl: '',
  uploadDirectory: '',
  isSecured: false,
  disableImageCompression: false,
  disableXAnalytics: false,
  language: '',
  mediaProcessing: false,
  sentryDsn: '',
  recaptchaSiteKey: '',
  googleLoginEnabled: false,
} as VariableContextInterface);
export const VariableContextComponent: FC<
  VariableContextInterface & {
    children: ReactNode;
  }
> = (props) => {
  const { children, ...otherProps } = props;
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // @ts-ignore
      window.vars = otherProps;
    }
  }, []);
  return (
    <VariableContext.Provider value={otherProps}>
      {children}
    </VariableContext.Provider>
  );
};
export const useVariables = () => {
  return useContext(VariableContext);
};
export const loadVars = () => {
  // @ts-ignore
  return window.vars as VariableContextInterface;
};
