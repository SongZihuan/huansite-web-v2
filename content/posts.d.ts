type ContentSection = {
  readonly id: string;
  readonly heading: string;
  readonly markdown: string;
  readonly subsections?: readonly ContentSection[];
};

declare const data: {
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
    readonly enAvailable?: boolean;
    readonly sections: readonly ContentSection[];
  }[];
};

export default data;
