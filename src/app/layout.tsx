import type { Metadata } from 'next';
import Script from 'next/script';
import { Inspector } from 'react-dev-inspector';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/components/auth-provider';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: '新应用 | 扣子编程',
    template: '%s | 扣子编程',
  },
  description:
    '扣子编程是一款一站式云端 Vibe Coding 开发平台。通过对话轻松构建智能体、工作流和网站，实现从创意到上线的无缝衔接。',
  keywords: [
    '扣子编程',
    'Coze Code',
    'Vibe Coding',
    'AI 编程',
    '智能体搭建',
    '工作流搭建',
    '网站搭建',
    '网站部署',
    '全栈开发',
    'AI 工程师',
  ],
  authors: [{ name: 'Coze Code Team', url: 'https://code.coze.cn' }],
  generator: 'Coze Code',
  openGraph: {
    title: '扣子编程 | 你的 AI 工程师已就位',
    description:
      '我正在使用扣子编程 Vibe Coding，让创意瞬间上线。告别拖拽，拥抱心流。',
    url: 'https://code.coze.cn',
    siteName: '扣子编程',
    locale: 'zh_CN',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className={`antialiased`} suppressHydrationWarning>
        <Script id="dark-reader-cleanup" strategy="beforeInteractive">{`
(function() {
  var attrs = ['data-darkreader-mode','data-darkreader-scheme','data-darkreader-inline-stroke','data-darkreader-inline-fill','data-darkreader-inline-color','data-darkreader-inline-bgcolor','data-darkreader-inline-bgimage','data-darkreader-inline-border','data-darkreader-inline-outline','data-darkreader-inline-shadow','data-darkreader-inline-background'];
  function clean(el){if(!el||!el.getAttribute)return;attrs.forEach(function(a){if(el.hasAttribute(a))el.removeAttribute(a)});var s=el.getAttribute('style');if(s&&s.indexOf('--darkreader')!==-1){var n=s.replace(/--darkreader[^;]*;?/g,'').trim();if(n)el.setAttribute('style',n);else el.removeAttribute('style')}}
  function cleanAll(){document.querySelectorAll('[data-darkreader-mode],[data-darkreader-scheme],[data-darkreader-inline-stroke],[data-darkreader-inline-fill],[style*="--darkreader"]').forEach(clean)}
  cleanAll();
  var ob=new MutationObserver(function(ms){var c=false;for(var i=0;i<ms.length;i++){var m=ms[i];if(m.type==='attributes'&&m.attributeName&&m.attributeName.indexOf('darkreader')!==-1){clean(m.target);c=true}else if(m.type==='childList'&&m.addedNodes.length>0)c=true}if(c)cleanAll()});
  ob.observe(document.documentElement,{attributes:true,childList:true,subtree:true,attributeFilter:attrs});
  setTimeout(function(){ob.disconnect();cleanAll()},3000);
})();
        `}</Script>
        <AuthProvider>
          {isDev && <Inspector />}
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
