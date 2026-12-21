declare const data: {
  readonly person: {
    readonly legalName: string;
    readonly nickname: string;
    readonly role: string;
    readonly location: string;
  };
  readonly bio: { readonly intro: string; readonly focus: string };
  readonly timeline: readonly {
    readonly period: string;
    readonly summary: string;
  }[];
  readonly values: readonly {
    readonly title: string;
    readonly detail: string;
  }[];
  readonly accounts: {
    readonly email: { readonly value: string; readonly link: string };
    readonly github: { readonly value: string; readonly link: string };
    readonly x: { readonly value: string; readonly link: string };
  };
};

export default data;
