import React, { useMemo, useState } from 'react';
import { Check, Lock, Sparkles, TrendingUp, X } from 'lucide-react';
import {
  CAREER_ASSETS,
  SHOP_CATEGORY_TABS,
  SHOP_ITEMS,
  SHOP_LEVELS,
  getShopLevelSpec,
} from '../game/careerData';
import { CareerItemCategory, CareerSaveState, CareerShopItem } from '../game/careerTypes';

interface CareerShopModalProps {
  save: CareerSaveState;
  onBuyItem: (item: CareerShopItem) => void;
  onClose: () => void;
}

type ShopModalTab = 'levels' | CareerItemCategory;

export const CareerShopModal: React.FC<CareerShopModalProps> = ({
  save,
  onBuyItem,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopModalTab>('consumable');

  const currentLevelSpec = getShopLevelSpec(save.shopLevel);
  const nextLevelSpec = SHOP_LEVELS.find((s) => s.level === save.shopLevel + 1) ?? null;

  const expProgressPct = useMemo(() => {
    if (currentLevelSpec.expToNext <= 0) return 100;
    return Math.min(100, Math.round((save.exp / currentLevelSpec.expToNext) * 100));
  }, [save.exp, currentLevelSpec.expToNext]);

  const filteredItems = useMemo(
    () => (tab === 'levels' ? [] : SHOP_ITEMS.filter((it) => it.category === tab)),
    [tab]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#281C1A]/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-[960px] max-h-[88vh] flex flex-col bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EFE4DC]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#2B1F1D]">花语进货与装潢工坊</h2>
            <p className="text-xs text-[#7B6660] mt-0.5">
              五大类 20 件精选耗材、饰品、设备与摆件 · 接待客单积累经验自动升级 Lv.1–Lv.10
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#9E6B24] tabular-nums">
              <img src={CAREER_ASSETS.icons.coin} alt="樱花金币" className="w-5 h-5 object-contain" />
              <span>{save.coins}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭进货与装潢"
              className="p-1.5 rounded-lg text-[#7A655F] hover:bg-[#F5ECE5] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="px-6 pt-3.5 pb-2.5 flex items-center gap-2 overflow-x-auto border-b border-[#F3EAE3]">
          {SHOP_CATEGORY_TABS.map((cat) => {
            const totalInCat = SHOP_ITEMS.filter((i) => i.category === cat.id).length;
            const ownedInCat = SHOP_ITEMS.filter(
              (i) => i.category === cat.id && save.ownedItemIds.includes(i.id)
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setTab(cat.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === cat.id
                    ? 'bg-[#C7496C] text-[#FFFDFB]'
                    : 'bg-[#F5EDE6] text-[#5B4843] hover:bg-[#EDE1D7]'
                }`}
              >
                {cat.label} ({ownedInCat}/{totalInCat})
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setTab('levels')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ml-auto ${
              tab === 'levels'
                ? 'bg-[#8C2842] text-[#FFFDFB]'
                : 'bg-[#FAF1F5] text-[#8C2842] hover:bg-[#F3E1E8]'
            }`}
          >
            等级与装潢（Lv.{save.shopLevel}/10）
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 salon-scroll">
          {tab === 'levels' ? (
            <div className="space-y-6">
              {/* Live EXP Progress Card */}
              <div className="p-4 rounded-xl bg-[#FAF3EC] border border-[#E6D7C8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#2B1F1D]">
                    <TrendingUp className="w-4 h-4 text-[#C7496C]" />
                    <span>
                      当前等级：Lv.{save.shopLevel} · {currentLevelSpec.name}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B5751]">{currentLevelSpec.decorHighlight}</p>
                  <div className="pt-1.5 flex items-center gap-3">
                    <div className="flex-1 max-w-xs h-2 rounded-full bg-[#EAE0D7] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#C7496C] to-[#E58AA3] transition-all duration-500"
                        style={{ width: `${expProgressPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#8C2842] tabular-nums">
                      {currentLevelSpec.expToNext > 0
                        ? `经验 ${save.exp} / ${currentLevelSpec.expToNext}`
                        : '已达满级 Lv.10'}
                    </span>
                  </div>
                </div>
                {nextLevelSpec ? (
                  <div className="text-xs text-[#5A4742] sm:text-right shrink-0">
                    <div className="font-semibold text-[#8C2842]">
                      下一级自动解锁：Lv.{nextLevelSpec.level} {nextLevelSpec.name}
                    </div>
                    <div className="text-[#78635D] mt-0.5">
                      每日基础客流 {nextLevelSpec.dailyCustomers} 位 · 无需金币卡关
                    </div>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6B49] shrink-0">
                    <Sparkles className="w-4 h-4" />
                    <span>街区传奇顶奢指尖花房</span>
                  </div>
                )}
              </div>

              {/* 3-Stage Visual Evolution Concept Showcase */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    title: '阶段一 · Lv.1–2 原木小铺',
                    desc: '阳光拱窗、原木台面与温馨灯串，开启街区常客口碑',
                    img: CAREER_ASSETS.stageWood,
                    reached: save.shopLevel >= 1,
                    active: save.shopLevel <= 2,
                  },
                  {
                    title: '阶段二 · Lv.3–6 花语沙龙',
                    desc: '奶油大理石前台、粉白蔷薇花环与双侧色胶展柜，迎来高定新娘',
                    img: CAREER_ASSETS.stageFloral,
                    reached: save.shopLevel >= 3,
                    active: save.shopLevel >= 3 && save.shopLevel <= 6,
                  },
                  {
                    title: '阶段三 · Lv.7–10 顶奢花房',
                    desc: '璀璨水晶吊灯、极光灯箱与全景繁花窗景，传奇美甲殿堂',
                    img: CAREER_ASSETS.stageLuxury,
                    reached: save.shopLevel >= 7,
                    active: save.shopLevel >= 7,
                  },
                ].map((stage) => (
                  <div
                    key={stage.title}
                    className={`rounded-xl border overflow-hidden transition-colors ${
                      stage.active
                        ? 'border-[#C7496C] bg-[#FDF6F8]'
                        : 'border-[#E6D9CE] bg-white'
                    }`}
                  >
                    <div className="relative h-36 overflow-hidden bg-[#F4EBE4]">
                      <img
                        src={stage.img}
                        alt={stage.title}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover ${
                          stage.reached ? '' : 'grayscale-[45%] opacity-80'
                        }`}
                      />
                    </div>
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#2E2220]">{stage.title}</span>
                        <span className="text-[11px] font-medium text-[#8C2842]">
                          {stage.active ? '当前阶段' : stage.reached ? '已达成' : '待解锁'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#75605A] mt-1 leading-relaxed">{stage.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* 10-Level Roadmap */}
              <div className="divide-y divide-[#F0E6DE] border-t border-[#F0E6DE]">
                {SHOP_LEVELS.map((lv) => {
                  const unlocked = save.shopLevel >= lv.level;
                  const isCurrent = save.shopLevel === lv.level;
                  return (
                    <div
                      key={lv.level}
                      className={`py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                        isCurrent ? 'bg-[#FDF6F8] rounded-lg' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-bold tabular-nums w-9 ${
                            unlocked ? 'text-[#C7496C]' : 'text-[#9B8780]'
                          }`}
                        >
                          Lv.{lv.level}
                        </span>
                        <span className="font-semibold text-[#2E2220]">{lv.name}</span>
                        <span className="text-[#86716B]">· 日均 {lv.dailyCustomers} 客</span>
                        <span className="hidden md:inline text-[#7D6862]">· {lv.decorHighlight}</span>
                      </div>
                      <span
                        className={`tabular-nums ${
                          isCurrent
                            ? 'text-[#C7496C] font-bold'
                            : unlocked
                              ? 'text-[#357A54] font-semibold'
                              : 'text-[#8C7770]'
                        }`}
                      >
                        {isCurrent
                          ? '当前等级'
                          : unlocked
                            ? '已解锁'
                            : lv.expToNext > 0
                              ? `升下级需 ${lv.expToNext} 经验`
                              : '满级传奇'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => {
                const owned = save.ownedItemIds.includes(item.id);
                const locked = save.shopLevel < item.unlockLevel;
                const canAfford = save.coins >= item.price;

                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-4 p-4 rounded-xl border transition-colors ${
                      owned
                        ? 'bg-[#F8FBF9] border-[#CFE3D6]'
                        : 'bg-white border-[#E6D9CE]'
                    }`}
                  >
                    <div className="w-15 h-15 rounded-xl bg-[#FAF4EE] border border-[#EFE3D9] flex items-center justify-center shrink-0 p-2">
                      <img
                        src={item.iconUrl}
                        alt={item.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#2E2220] truncate">{item.name}</h3>
                        {owned && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E7D55] shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            已拥有
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#8C2842] mt-0.5">
                        {item.effectLabel}
                      </div>
                      <p className="text-xs text-[#6E5A54] leading-relaxed mt-1">
                        {item.description}
                      </p>

                      {!owned && (
                        <div className="mt-3">
                          {locked ? (
                            <span className="inline-flex items-center gap-1 text-xs text-[#8F7B75]">
                              <Lock className="w-3.5 h-3.5" />
                              店铺达到 Lv.{item.unlockLevel} 自动解锁
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => onBuyItem(item)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
                                canAfford
                                  ? 'bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] cursor-pointer'
                                  : 'bg-[#ECE1D8] text-[#9A857E] cursor-not-allowed'
                              }`}
                            >
                              <img
                                src={CAREER_ASSETS.icons.coin}
                                alt=""
                                className="w-3.5 h-3.5 object-contain"
                              />
                              <span>购置 · {item.price} 金币</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Next-Level Decor Preview Strip */}
        <div className="px-6 py-2.5 bg-[#FAF5F0] border-t border-[#EFE4DC] flex items-center justify-between text-[11px] text-[#7B6660]">
          <span>
            下一级装潢预告：
            {nextLevelSpec
              ? `Lv.${nextLevelSpec.level} ${nextLevelSpec.name} — ${nextLevelSpec.decorHighlight}`
              : '已达 Lv.10 顶奢指尖花房满级！'}
          </span>
          <span className="tabular-nums font-medium text-[#5A4742]">
            已购置 {save.ownedItemIds.length}/{SHOP_ITEMS.length} 件物品
          </span>
        </div>
      </div>
    </div>
  );
};
