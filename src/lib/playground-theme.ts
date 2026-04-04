export const PLAYGROUND_COLORS = {
  basin: {
    text: 'text-blue-500',
    hover: 'hover:text-blue-500/90',
    background: 'hover:bg-blue-500/10',
  },

  stream: {
    text: 'text-emerald-500',
    hover: 'hover:text-emerald-500/90',
    background: 'hover:bg-emerald-500/10',
  },

  token: {
    text: 'text-purple-500',
    hover: 'hover:text-purple-500/90',
    background: 'hover:bg-purple-500/10',
  },

  link: {
    text: 'text-blue-500',
    hover: 'hover:text-blue-500/90',
  },

  status: {
    warning: {
      text: 'text-yellow-500',
    },
  },

  neutral: {
    text: {
      subtle: 'dark:text-zinc-500 text-zinc-600',
    },
  },
} as const;
