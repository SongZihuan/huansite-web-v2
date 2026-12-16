import { businesses } from '#/lib/businesses.ts';

export function homeBusinesses(toolboxName: string, toolboxTagline: string) {
  return [
    ...businesses.map((item) => ({
      id: item.id,
      name: item.name,
      tagline: item.tagline,
      url:
        item.id === 'app-launch-kit'
          ? `${item.url}/?utm_source=song-zh&utm_medium=referral`
          : item.url,
    })),
    {
      id: 'toolbox',
      name: toolboxName,
      tagline: toolboxTagline,
      url: 'https://tools.song-zh.com/?utm_source=song-zh&utm_medium=referral',
    },
  ];
}
