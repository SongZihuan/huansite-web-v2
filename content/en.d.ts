type ContentSection = {
  readonly id: string;
  readonly heading: string;
  readonly markdown: string;
  readonly subsections?: readonly ContentSection[];
};

type Profile = typeof import('./profile.d.ts')['default'];
type Codehuan = typeof import('./codehuan.d.ts')['default'];
type BusinessCatalog = typeof import('./business.d.ts')['default'];
type WebsiteCatalog = Readonly<
  Record<
    string,
    {
      readonly copyright: { readonly name: string; readonly startYear: number };
      readonly filing?: {
        readonly icp: { readonly number: string; readonly url: string };
        readonly publicSecurity: {
          readonly number: string;
          readonly url: string;
        };
      };
    }
  >
>;
type ContentProjects = typeof import('./projects.d.ts')['default'];

declare const data: {
  readonly profile: Profile | null;
  readonly codehuan: Codehuan | null;
  readonly business: BusinessCatalog | null;
  readonly website: WebsiteCatalog | null;
  readonly projects: ContentProjects | null;
  readonly posts: readonly {
    readonly slug: string;
    readonly title: string;
    readonly description: string;
    readonly publishedAt?: string;
    readonly updatedAt?: string;
    readonly seoTitle?: string;
    readonly metaDescription: string;
    readonly shortDescription: string;
    readonly lead?: string;
    readonly featured?: boolean;
    readonly category?: string;
    readonly tags?: readonly string[];
    readonly tips?: readonly string[];
    readonly aiTranslated?: boolean;
    readonly sections: readonly ContentSection[];
  }[];
  readonly missingPosts: readonly string[];
};

export default data;
