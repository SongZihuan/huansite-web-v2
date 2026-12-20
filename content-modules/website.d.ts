type WebsiteSite = {
  readonly copyright: { readonly name: string; readonly startYear: number };
  readonly filing: {
    readonly icp: { readonly number: string; readonly url: string };
    readonly publicSecurity: { readonly number: string; readonly url: string };
  };
};

declare const data: Readonly<Record<string, WebsiteSite>>;

export default data;
