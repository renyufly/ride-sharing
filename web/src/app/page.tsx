import Link from "next/link";

const modes = [
  {
    number: "01",
    title: "实时派单",
    description: "在地图上放置骑手和订单，观察派单邀请，体验接单、拒单与重新分配。",
    features: ["骑手在线连接", "单订单与批量派单", "订单状态与事件追踪"],
    href: "/matcher?mode=live",
    action: "体验实时派单",
  },
  {
    number: "02",
    title: "模拟匹配与性能分析",
    description: "生成一组骑手和订单，对比匹配策略，查看效率、距离和骑手负载的变化。",
    features: ["最近骑手与负载均衡", "吞吐、延迟与公平性", "Deferred 订单重试"],
    href: "/matcher?mode=simulation",
    action: "开始匹配实验",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <a href="#experiences" className="sr-only z-50 rounded bg-white p-3 focus:not-sr-only focus:absolute focus:left-4 focus:top-4">
        跳到体验入口
      </a>
      <header className="border-b border-slate-200 bg-white">
        <nav aria-label="主导航" className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600">
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">M</span>
            <span className="text-lg font-semibold tracking-tight">Matcher</span>
          </Link>
          <Link href="/matcher" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
            打开工作台 <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-sm font-semibold tracking-wide text-blue-700">订单匹配 · 实时派单 · 性能分析</p>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl sm:leading-tight">
            让每一次匹配，<br />都有迹可循。
          </h1>
          <p className="mt-6 max-w-lg text-base leading-8 text-slate-600">
            从寻找附近骑手，到等待接单、重新分配，再到分析匹配效率。
            在地图和数据中，探索订单如何找到合适的骑手。
          </p>
          <a href="#experiences" className="mt-8 inline-flex min-h-12 items-center gap-5 rounded-xl bg-blue-600 px-6 py-3 font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600">
            选择体验模式 <span aria-hidden="true">↓</span>
          </a>
        </div>

        <figure className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 text-sm">
            <span className="font-medium text-slate-700">从候选搜索到订单分配</span>
            <span className="text-xs text-slate-500">流程示意</span>
          </div>
          <svg viewBox="0 0 440 270" role="img" aria-labelledby="matching-diagram-title" className="h-auto w-full">
            <title id="matching-diagram-title">一个订单搜索附近的三个候选骑手，最终选中其中一位骑手</title>
            <defs>
              <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e2e8f0" />
              </pattern>
            </defs>
            <rect width="440" height="270" fill="#f8fafc" />
            <rect width="440" height="270" fill="url(#map-grid)" />
            <circle cx="180" cy="140" r="100" fill="#eff6ff" fillOpacity="0.7" stroke="#bfdbfe" strokeDasharray="5 5" />
            <path d="M180 140 L100 65 M180 140 L95 210" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 5" />
            <path d="M180 140 L285 105" stroke="#2563eb" strokeWidth="3" />
            <circle cx="100" cy="65" r="9" fill="#94a3b8" stroke="white" strokeWidth="4" />
            <circle cx="95" cy="210" r="9" fill="#94a3b8" stroke="white" strokeWidth="4" />
            <circle cx="285" cy="105" r="18" fill="#dbeafe" />
            <circle cx="285" cy="105" r="9" fill="#2563eb" stroke="white" strokeWidth="3" />
            <rect x="169" y="129" width="22" height="22" rx="6" fill="#0f172a" stroke="white" strokeWidth="3" />
            <text x="158" y="178" fontSize="13" fill="#334155">订单</text>
            <text x="309" y="110" fontSize="13" fill="#1d4ed8">选中骑手</text>
          </svg>
          <figcaption className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
            <span>01 搜索附近骑手</span><span>02 选择候选</span><span>03 发起邀请</span>
          </figcaption>
        </figure>
      </section>

      <section id="experiences" aria-labelledby="experiences-title" className="mx-auto max-w-6xl scroll-mt-8 px-5 pb-20 sm:px-8">
        <div className="mb-7">
          <h2 id="experiences-title" className="text-2xl font-semibold tracking-tight">从这里开始</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">观察一次派单交互流程，或运行一场可配置的模拟实验。</p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {modes.map((mode) => (
            <article key={mode.number} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <span className="font-mono text-sm text-blue-600">/ {mode.number}</span>
              <h3 className="mt-4 text-xl font-semibold">{mode.title}</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">{mode.description}</p>
              <ul className="mb-8 mt-5 space-y-3 text-sm text-slate-700">
                {mode.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-3"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-500" />{feature}</li>
                ))}
              </ul>
              <Link href={mode.href} className="mt-auto flex min-h-12 items-center justify-between rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-blue-50 hover:text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
                {mode.action}<span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </div>
      </section>
      <footer className="border-t border-slate-200 px-5 py-6 text-center text-xs leading-6 text-slate-500">
        Matcher · 用地图观察分配，用数据理解策略
      </footer>
    </main>
  );
}
