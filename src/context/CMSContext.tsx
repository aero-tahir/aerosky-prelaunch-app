import React, { createContext, useContext } from 'react';
import { StrapiSiteSettings } from '../types/strapi';
import { STATIC_SITE_SETTINGS } from '../data/cmsContent';

interface CMSContextProps {
  siteSettings: StrapiSiteSettings;
  loading: boolean;
}

const CMSContext = createContext<CMSContextProps>({
  siteSettings: STATIC_SITE_SETTINGS,
  loading: false
});

export const CMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <CMSContext.Provider value={{ siteSettings: STATIC_SITE_SETTINGS, loading: false }}>
      {children}
    </CMSContext.Provider>
  );
};

export const useSiteSettings = () => useContext(CMSContext).siteSettings;
export const useCMSLoading = () => useContext(CMSContext).loading;
export const useCMSContext = () => useContext(CMSContext);
