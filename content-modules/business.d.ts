declare const data: {
  readonly businesses: readonly {
    readonly id: string;
    readonly name: string;
    readonly tagline: string;
    readonly summary?: string;
    readonly url: string;
    readonly status: string;
    readonly tags: readonly string[];
  }[];
};

export default data;
