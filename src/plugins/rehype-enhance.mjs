import GithubSlugger from 'github-slugger';

/**
 * rehype 插件：正文增强
 * 1. h2/h3 生成与 Astro 一致的 id，并追加锚点链接（hover 显示 #）
 *    —— Astro 内置 rehypeHeadingIds 在用户插件之后运行，发现已有 id 会直接沿用
 * 2. 外链自动加 target="_blank" rel="noopener noreferrer" + ext-link class
 * 3. 图片加 loading="lazy" decoding="async"
 */
export default function rehypeEnhance(options = {}) {
  const site = options.site || 'https://blog.cosmoxing.com';

  function walk(node, fn) {
    if (!node || typeof node !== 'object') return;
    fn(node);
    if (Array.isArray(node.children)) {
      for (const child of node.children) walk(child, fn);
    }
  }

  function headingText(node) {
    let text = '';
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        if (child.type === 'text') text += child.value.replace(/\{/g, '${');
        else if (child.type === 'element') text += headingText(child);
      }
    }
    return text;
  }

  return (tree) => {
    const slugger = new GithubSlugger();

    walk(tree, (node) => {
      if (node.type !== 'element') return;

      if (node.tagName === 'img') {
        node.properties = node.properties || {};
        if (!('loading' in node.properties)) node.properties.loading = 'lazy';
        if (!('decoding' in node.properties)) node.properties.decoding = 'async';
        return;
      }

      if (node.tagName === 'a') {
        const props = (node.properties = node.properties || {});
        const href = String(props.href ?? '');
        const isExternal = /^https?:\/\//i.test(href) && !(site && href.startsWith(site));
        if (isExternal) {
          props.target = '_blank';
          props.rel = 'noopener noreferrer';
          const cls = props.className;
          const list = Array.isArray(cls) ? cls : cls ? [String(cls)] : [];
          if (!list.includes('ext-link')) list.push('ext-link');
          props.className = list;
        }
        return;
      }

      if (node.tagName === 'h2' || node.tagName === 'h3') {
        const props = (node.properties = node.properties || {});
        if (typeof props.id !== 'string') {
          let slug = slugger.slug(headingText(node));
          if (slug.endsWith('-')) slug = slug.slice(0, -1);
          props.id = slug;
        }
        node.children = node.children || [];
        node.children.push({
          type: 'element',
          tagName: 'a',
          properties: {
            href: '#' + props.id,
            className: ['heading-anchor'],
            ariaHidden: 'true',
            tabIndex: -1
          },
          children: [{ type: 'text', value: '#' }]
        });
      }
    });
  };
}
