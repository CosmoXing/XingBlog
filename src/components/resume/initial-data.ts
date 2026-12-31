import { DEFAULT_FIELD_ORDER, DEFAULT_PHOTO_CONFIG } from './constants'
import type { GlobalSettings, ResumeData } from './types'

/** 种子缺少 id / 时间戳 / 模板，由 store 在创建时补齐 */
export type ResumeSeed = Omit<ResumeData, 'id' | 'createdAt' | 'updatedAt' | 'templateId'>

const initialGlobalSettings: GlobalSettings = {
  baseFontSize: 14,
  pagePadding: 32,
  paragraphSpacing: 12,
  lineHeight: 1.6,
  sectionSpacing: 16,
  headerSize: 18,
  subheaderSize: 15,
  useIconMode: true,
  themeColor: '#000000',
  centerSubtitle: true,
  pageBreakLinesVisible: true
}

export const sampleResume: ResumeSeed = {
  title: '新建简历',
  basic: {
    name: 'CosmoXing',
    title: '前端开发工程师',
    employementStatus: '',
    email: 'hello@cosmoxing.com',
    phone: '',
    location: '中国',
    birthDate: '',
    fieldOrder: DEFAULT_FIELD_ORDER,
    icons: {
      email: 'Mail',
      phone: 'Phone',
      birthDate: 'CalendarRange',
      employementStatus: 'Briefcase',
      location: 'MapPin'
    },
    photoConfig: DEFAULT_PHOTO_CONFIG,
    customFields: [
      {
        id: 'custom-blog',
        label: '个人博客',
        value: 'blog.cosmoxing.com',
        icon: 'Globe',
        visible: true,
        displayLabel: false
      }
    ],
    photo: '/avatar.jpg',
    githubKey: '',
    githubUseName: '',
    githubContributionsVisible: false
  },
  education: [
    {
      id: 'edu-1',
      school: '某某大学',
      major: '计算机科学与技术',
      degree: '本科',
      startDate: '2019/09',
      endDate: '2023/06',
      visible: true,
      gpa: '',
      description: `<ul>
        <li>主修课程：数据结构、算法设计、操作系统、计算机网络、Web 开发</li>
        <li>担任校技术社团负责人，组织多场前端技术分享会</li>
      </ul>`
    }
  ],
  skillContent: `<ul>
    <li>前端基础：HTML / CSS / JavaScript (ES2020+)，TypeScript，语义化与无障碍实践</li>
    <li>框架生态：Vue 3 / React 19，组件化设计、状态管理与性能调优</li>
    <li>工程化：Vite / Astro，Git 协作，CI/CD，Lighthouse 与首屏性能优化</li>
    <li>服务端：Node.js 服务开发，RESTful API 设计，SQL / Redis 基础</li>
    <li>设计与协作：Figma 还原与切图规范，技术文档写作与方案评审</li>
  </ul>`,
  selfEvaluationContent: '',
  experience: [
    {
      id: 'exp-1',
      company: '某某科技有限公司',
      position: '前端开发工程师',
      date: '2023/07 - 至今',
      visible: true,
      details: `<ul>
        <li>负责核心产品的前端架构与迭代，主导页面性能优化，首屏加载时间下降约 40%</li>
        <li>搭建团队组件库与规范文档，减少重复开发工作量</li>
        <li>与设计、后端协作推动需求落地，参与技术方案评审</li>
      </ul>`
    }
  ],
  draggingProjectId: null,
  projects: [
    {
      id: 'proj-1',
      name: '深空观测站 · 个人博客',
      role: '独立开发',
      date: '2026/10 - 至今',
      description: `<ul>
        <li>基于 Astro 5 + Content Collections 的静态博客，Cloudflare Pages 托管</li>
        <li>实现星野 Canvas、三栏阅读布局、全文搜索与跨页续播音乐播放器</li>
        <li>构建时生成 OG 分享图与 RSS 全文，完善 SEO 与站点性能</li>
      </ul>`,
      visible: true,
      link: 'blog.cosmoxing.com',
      linkLabel: ''
    },
    {
      id: 'proj-2',
      name: '某某管理系统',
      role: '前端负责人',
      date: '2024/03 - 2024/12',
      description: `<ul>
        <li>权限系统与动态路由设计，表格 / 表单密集型中后台页面</li>
        <li>推动构建流程升级，首屏体积下降 35%</li>
      </ul>`,
      visible: true
    }
  ],
  menuSections: [
    { id: 'basic', title: '基本信息', icon: 'User', enabled: true, order: 0 },
    { id: 'skills', title: '专业技能', icon: 'Zap', enabled: true, order: 1 },
    { id: 'experience', title: '工作经历', icon: 'Briefcase', enabled: true, order: 2 },
    { id: 'projects', title: '项目经历', icon: 'Rocket', enabled: true, order: 3 },
    { id: 'education', title: '教育经历', icon: 'GraduationCap', enabled: true, order: 4 }
  ],
  certificates: [],
  customData: {},
  activeSection: 'basic',
  globalSettings: initialGlobalSettings
}

export const blankResume: ResumeSeed = {
  ...sampleResume,
  title: '新建简历',
  basic: {
    ...sampleResume.basic,
    name: '',
    title: '',
    email: '',
    phone: '',
    location: '',
    birthDate: '',
    employementStatus: '',
    photo: '',
    photoConfig: DEFAULT_PHOTO_CONFIG,
    customFields: []
  },
  education: [],
  skillContent: '',
  selfEvaluationContent: '',
  experience: [],
  projects: [],
  certificates: [],
  customData: {},
  menuSections: [sampleResume.menuSections[0]]
}
