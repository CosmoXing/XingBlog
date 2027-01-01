import { config, fields, collection, singleton } from '@keystatic/core';

/**
 * 本地 `npm run dev` 时用 local 模式，直接改 src/content 里的文件；
 * 构建/部署时自动切到 Keystatic Cloud。
 *
 * Cloud 项目名在 Cloudflare Pages 的环境变量里配置：
 *   PUBLIC_KEYSTATIC_PROJECT = 你的 team/项目名
 */
const storage =
  import.meta.env.PUBLIC_KEYSTATIC_STORAGE === 'local'
    ? ({ kind: 'local' } as const)
    : ({ kind: 'cloud' } as const);

const cloudProject =
  (import.meta.env.PUBLIC_KEYSTATIC_PROJECT as string | undefined) ?? 'your-team/cosmoxing';

function blogCollection(label: string, folder: string, category: string) {
  return collection({
    label,
    slugField: 'title',
    path: `src/content/blog/${folder}/*` as `${string}/*`,
    format: { contentField: 'body' },
    schema: {
      title: fields.slug({ name: { label: '标题' } }),
      description: fields.text({
        label: '摘要',
        description: '会出现在卡片、搜索和 RSS 里，建议 30–60 字',
        multiline: true,
        validation: { isRequired: true }
      }),
      cover: fields.image({
        label: '封面图',
        description: '可选。建议 16:9，不上传则使用自动生成的星图封面',
        directory: 'public/images/covers',
        publicPath: '/images/covers'
      }),
      pubDate: fields.date({
        label: '发布日期',
        validation: { isRequired: true }
      }),
      category: fields.select({
        label: '分类',
        options: [{ label: category, value: category }],
        defaultValue: category
      }),
      tags: fields.array(fields.text({ label: '标签' }), {
        label: '标签',
        itemLabel: (props) => props.value
      }),
      pinned: fields.checkbox({ label: '置顶', defaultValue: false }),
      draft: fields.checkbox({ label: '草稿', defaultValue: false }),
      body: fields.mdx({
        label: '正文',
        extension: 'md',
        options: {
          table: true,
          codeBlock: true,
          image: {
            directory: 'public/images',
            publicPath: '/images'
          }
        }
      })
    }
  });
}

export default config({
  storage,
  cloud: { project: cloudProject },
  ui: {
    brand: { name: 'CosmoXing 控制台' }
  },
  singletons: {
    now: singleton({
      label: '此刻',
      path: 'src/content/now',
      format: { data: 'json' },
      schema: {
        doing: fields.text({
          label: '在做',
          validation: { isRequired: true }
        }),
        reading: fields.text({
          label: '在读',
          validation: { isRequired: true }
        }),
        listening: fields.text({
          label: '在听',
          validation: { isRequired: true }
        })
      }
    }),
    siteinfo: singleton({
      label: '站点信息',
      path: 'src/content/siteinfo',
      format: { data: 'json' },
      schema: {
        items: fields.array(
          fields.object({
            key: fields.text({
              label: '名称',
              validation: { isRequired: true }
            }),
            value: fields.text({
              label: '内容',
              validation: { isRequired: true }
            })
          }),
          {
            label: '信息行',
            itemLabel: (props) => props.fields.key.value
          }
        )
      }
    }),
    compass: singleton({
      label: '网址导航',
      path: 'src/content/compass',
      format: { data: 'json' },
      schema: {
        groups: fields.array(
          fields.object({
            group: fields.text({
              label: '分组名称',
              validation: { isRequired: true }
            }),
            items: fields.array(
              fields.object({
                name: fields.text({
                  label: '名称',
                  validation: { isRequired: true }
                }),
                desc: fields.text({
                  label: '描述'
                }),
                url: fields.text({
                  label: '网址',
                  validation: { isRequired: true }
                }),
                logo: fields.image({
                  label: 'Logo',
                  description: '可选，建议正方形；不上传则显示名称首字母',
                  directory: 'public/images/logos',
                  publicPath: '/images/logos'
                })
              }),
              {
                label: '站点',
                itemLabel: (props) => props.fields.name.value
              }
            )
          }),
          {
            label: '分组',
            itemLabel: (props) => props.fields.group.value
          }
        )
      }
    }),
    contacts: singleton({
      label: '找到我',
      path: 'src/content/contacts',
      format: { data: 'json' },
      schema: {
        items: fields.array(
          fields.object({
            name: fields.text({
              label: '名称',
              validation: { isRequired: true }
            }),
            handle: fields.text({
              label: '副标题'
            }),
            url: fields.text({
              label: '链接',
              validation: { isRequired: true }
            }),
            icon: fields.select({
              label: '图标',
              options: [
                { label: 'GitHub', value: 'github' },
                { label: '邮箱', value: 'mail' },
                { label: 'RSS', value: 'rss' },
                { label: '用户', value: 'user' },
                { label: '链接', value: 'link' }
              ],
              defaultValue: 'link'
            })
          }),
          {
            label: '联系方式',
            itemLabel: (props) => props.fields.name.value
          }
        )
      }
    })
  },
  collections: {
    tech: blogCollection('技术', 'tech', '技术'),
    life: blogCollection('生活', 'life', '生活'),
    reading: blogCollection('读书', 'reading', '读书'),
    notes: blogCollection('随笔', 'notes', '随笔'),
    moments: collection({
      label: '动态',
      slugField: 'slug',
      path: 'src/content/moments/*',
      format: { contentField: 'body' },
      schema: {
        slug: fields.slug({
          name: {
            label: '标识',
            description: '用于文件名，建议写成 2026-10-20-主题'
          }
        }),
        date: fields.date({
          label: '日期',
          validation: { isRequired: true }
        }),
        body: fields.mdx({
          label: '内容',
          extension: 'md'
        })
      }
    }),
    projects: collection({
      label: '项目',
      slugField: 'title',
      path: 'src/content/projects/*',
      format: { data: 'json' },
      schema: {
        title: fields.slug({ name: { label: '名称' } }),
        summary: fields.text({
          label: '简介',
          description: '一两句话说明它是什么、做到了什么',
          multiline: true,
          validation: { isRequired: true }
        }),
        category: fields.select({
          label: '分类',
          options: [
            { label: '站点', value: 'site' },
            { label: '工具', value: 'tool' },
            { label: '实验', value: 'experiment' }
          ],
          defaultValue: 'tool'
        }),
        phase: fields.select({
          label: '阶段',
          description: '构建中=仍在打磨，已发布=可正常使用',
          options: [
            { label: '构建中', value: 'building' },
            { label: '已发布', value: 'shipped' }
          ],
          defaultValue: 'building'
        }),
        technologies: fields.array(fields.text({ label: '技术' }), {
          label: '技术栈',
          itemLabel: (props) => props.value
        }),
        featured: fields.checkbox({ label: '置顶展示', defaultValue: false }),
        repository: fields.url({ label: '源码地址（可选）' }),
        homepage: fields.url({ label: '在线地址（可选）' }),
        year: fields.text({ label: '年份（可选）' }),
        order: fields.number({
          label: '排序',
          description: '数字越小越靠前'
        })
      }
    })
  }
});
