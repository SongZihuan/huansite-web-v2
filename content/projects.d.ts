declare const data: {
  readonly owner: string;
  readonly projects: readonly {
    readonly repo: string;
    readonly name: string;
    readonly summary: string;
    readonly category: string;
    readonly language: string;
    readonly featured: boolean;
  }[];
};

export default data;
