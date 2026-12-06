export default {
  extends: ['@commitlint/config-angular'],
  rules: {
    // 除标题外必须提供简明正文，便于后续通过 Git 历史追溯需求场景与变更原因
    'body-empty': [2, 'never'],
    'body-min-length': [2, 'always', 10],
  },
};
