# 《指尖花语 · 美甲工坊》完整设计、美工与代码打包

## 目录说明

- **01_设计文档与预览/**
  - `01_养成模式与美工全案.html`：完整门窗迎客养成系统设计、经济曲线与美工视觉方案（直接双击用浏览器打开）。
  - `02_36种女性顾客与6大性格动画全案.html`：8 大圈层 36 种女性顾客图谱 + 6 套性格化步态物理动画规范。
  - `03_2D美工与角色动画实机预览.html`：离线可运行的交互动画预览器，直接双击打开即可切换角色、试玩推门风铃、步态起伏与早午晚光影。

- **02_AIStudio代码与配置/**
  - `AI_STUDIO_一键复制指令包.md`：可直接全选复制粘贴给 Google AI Studio 助手的完整接入指令与源码。
  - `careerConfig.ts` / `careerConfig.json`：房间、物品、角色、等级经验与订单配置。
  - `careerEngine.ts`：随机订单拼装、四维评分结算与 `useCareerStore` 持久化状态机。
  - `SalonLobby.tsx`：零外部依赖的门窗迎客 React + Tailwind 组件（带物理风铃、樱花粒子、丝滑步态、呼吸眨眼与商店抽屉）。

- **03_2D美工素材包/**
  - `scenes/`：16:9 门窗主背景 `lobby_bg.jpg`、前景大理石遮罩层 `lobby_counter_fg.png`、店铺升级三联图。
  - `characters_transparent_20/`：20 位统一治愈 2D 画风、已抠好透明底的女性顾客半身立绘 PNG（`01_sweet_college.png` 至 `20_silver_grandma.png`）。
  - `icons_transparent_8/`：8 枚已抠好透明底的养成货币、耗材与设施图标 PNG。
  - `raw_sheets/`：所有高清原始 16:9 设定原图，便于后续二创或二次精修。
