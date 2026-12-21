declare const data: {
  readonly name: string;
  readonly type: string;
  readonly owner: string;
  readonly location: string;
  readonly intro: string;
  readonly receptionist: {
    readonly name: string;
    readonly role: string;
    readonly intro: string;
  };
  readonly licensing: { readonly articles: string; readonly code: string };
  readonly contacts: {
    readonly items: readonly {
      readonly name: string;
      readonly value: string;
      readonly link?: string;
    }[];
    readonly tips: string;
    readonly impersonationNote: string;
  };
  readonly announcements: readonly {
    readonly text: string;
    readonly url?: string;
    readonly linkLabel?: string;
  }[];
  readonly quickLinks: readonly {
    readonly label: string;
    readonly url: string;
    readonly badge?: string;
  }[];
  readonly headerLinks: readonly {
    readonly label: string;
    readonly url: string;
  }[];
  readonly footerLinks: readonly {
    readonly label: string;
    readonly url: string;
  }[];
};

export default data;
