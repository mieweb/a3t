import { defineConfig } from 'vitepress';

const repository = process.env.GITHUB_REPOSITORY || '';
const repositoryName = repository.split('/')[1] || '';
const isPagesBuild = process.env.GITHUB_ACTIONS === 'true';
const base = isPagesBuild && repositoryName && !repository.endsWith('.github.io')
  ? `/${repositoryName}/`
  : '/';

export default defineConfig({
  title: 'a3t',
  description: 'Universal overrideable asset loader for JS/TS',
  base,
  cleanUrls: true,
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'API', link: '/api' },
      { text: 'GitHub', link: 'https://github.com/mieweb/a3t' },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Guide',
          items: [
            { text: 'Overview', link: '/guide/overview' },
            { text: 'Getting Started', link: '/guide/getting-started' },
            { text: 'Advanced Usage', link: '/guide/advanced' },
            { text: 'Browser Entry', link: '/guide/browser' },
            { text: 'Minimongo Backend', link: '/guide/minimongo' },
            { text: 'Write Surface', link: '/guide/write-surface' },
          ],
        },
      ],
      '/': [
        {
          text: 'Reference',
          items: [
            { text: 'API', link: '/api' },
          ],
        },
      ],
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/mieweb/a3t' },
    ],
    footer: {
      message: 'MPL-2.0',
      copyright: 'Copyright © Medical Informatics Engineering, Inc.',
    },
  },
});
