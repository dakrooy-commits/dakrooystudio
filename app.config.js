// Na versão para iPhone (GitHub Pages) o app fica em /dakrooystudio; no PC, na raiz.
module.exports = ({ config }) => (process.env.EXPO_PUBLIC_BASE ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.EXPO_PUBLIC_BASE } } : config)
