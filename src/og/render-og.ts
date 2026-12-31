import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

// 构建时读取（用 cwd 定位，避免 Vite 把 otf 当模块解析）
const fontData = fs.readFileSync(path.resolve(process.cwd(), 'src/assets/og/NotoSansSC-Bold.otf'));

export interface OgProps {
  title: string;
  description?: string;
  badge?: string;
  footer?: string;
}

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? clean.slice(0, max - 1) + '…' : clean;
}

function titleSize(title: string): number {
  const len = title.length;
  if (len <= 11) return 76;
  if (len <= 18) return 62;
  if (len <= 28) return 52;
  return 44;
}

export async function renderOgSvg(props: OgProps): Promise<string> {
  const { title, description, badge, footer = 'blog.cosmoxing.com' } = props;

  const tree = {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        padding: '0px',
        backgroundColor: '#05070C',
        backgroundImage:
          'radial-gradient(circle at 92% 0%, rgba(56,189,248,0.26), transparent 50%), radial-gradient(circle at 0% 100%, rgba(129,140,248,0.20), transparent 52%)',
        fontFamily: 'Noto Sans SC',
        color: '#E9EFF8',
        overflow: 'hidden'
      },
      children: [
        // 装饰：大圆弧
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              width: '520px',
              height: '520px',
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,0.10)',
              right: '-150px',
              top: '-190px'
            }
          }
        },
        // 装饰：球体
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              width: '270px',
              height: '270px',
              borderRadius: '50%',
              right: '66px',
              top: '92px',
              background:
                'radial-gradient(circle at 32% 28%, rgba(110,231,249,0.42), rgba(56,189,248,0.10) 46%, rgba(6,11,20,0) 72%)',
              border: '1px solid rgba(255,255,255,0.16)'
            }
          }
        },
        // 左上：站点标识（绝对定位，避免文本宽度测量影响对齐）
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              left: '76px',
              top: '58px',
              display: 'flex',
              alignItems: 'center',
              gap: '13px',
              fontSize: '21px',
              letterSpacing: '3px',
              whiteSpace: 'nowrap'
            },
            children: [
              {
                type: 'div',
                props: {
                  style: { width: '13px', height: '13px', borderRadius: '50%', background: '#6EE7F9', flexShrink: 0 }
                }
              },
              { type: 'span', props: { style: { color: 'rgba(233,239,248,0.95)' }, children: 'COSMOXING' } },
              { type: 'span', props: { style: { color: 'rgba(152,167,189,0.85)' }, children: '/ 深空观测站' } }
            ]
          }
        },
        // 右上：badge
        ...(badge
          ? [
              {
                type: 'div',
                props: {
                  style: {
                    position: 'absolute',
                    right: '76px',
                    top: '58px',
                    fontSize: '21px',
                    letterSpacing: '2px',
                    color: 'rgba(152,167,189,0.85)',
                    whiteSpace: 'nowrap'
                  },
                  children: badge
                }
              }
            ]
          : []),
        // 中部：装饰线 + 标题 + 摘要
        {
          type: 'div',
          props: {
            style: {
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              marginTop: '162px',
              marginLeft: '76px',
              marginRight: '196px'
            },
            children: [
              {
                type: 'div',
                props: {
                  style: { width: '58px', height: '3px', background: '#6EE7F9', borderRadius: '2px' }
                }
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: `${titleSize(title)}px`,
                    lineHeight: 1.3,
                    fontWeight: 700,
                    color: '#F3F7FD',
                    marginTop: '22px'
                  },
                  children: title
                }
              },
              ...(description
                ? [
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontSize: '25px',
                          lineHeight: 1.65,
                          color: 'rgba(152,167,189,0.92)',
                          marginTop: '20px',
                          maxWidth: '860px'
                        },
                        children: truncate(description, 54)
                      }
                    }
                  ]
                : [])
            ]
          }
        },
        // 左下：域名
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              left: '76px',
              top: '556px',
              fontSize: '20px',
              letterSpacing: '2px',
              color: 'rgba(107,123,147,0.95)',
              whiteSpace: 'nowrap'
            },
            children: footer
          }
        },
        // 右下：标语
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              right: '76px',
              top: '556px',
              fontSize: '20px',
              letterSpacing: '2px',
              color: 'rgba(107,123,147,0.95)',
              whiteSpace: 'nowrap'
            },
            children: '把想法写进星图里'
          }
        }
      ]
    }
  };

  return satori(tree as never, {
    width: 1200,
    height: 630,
    fonts: [{ name: 'Noto Sans SC', data: fontData, weight: 700, style: 'normal' }]
  });
}

export async function renderOgPng(props: OgProps): Promise<Uint8Array> {
  const svg = await renderOgSvg(props);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: { loadSystemFonts: false }
  });
  return resvg.render().asPng();
}
