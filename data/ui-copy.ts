import type { DishCategoryFilter, Locale, SeasonKey } from '@/types/editorial';

export const HERO_INGREDIENT_IMAGE = '/frames/loop_360/frame_0001.webp';

export const PLATING_STAGE_IMAGE = '/frames/motion_end/frame_0001.webp';

export interface SeasonShowcaseCopy {
  seasonTag: string;
  phase1Tag: string;
  phase2Tag: string;
  phase3Tag: string;
  title: string;
  italicKeyword: string;
  subtitle: string;
  ingredientsTelemetry?: string;
}

export type SeasonMenuTargetKey =
  | 'intro'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'fieldNotes';

export interface SeasonMenuCopy {
  triggerAriaLabel: string;
  navAriaLabel: string;
  activeSuffix: string;
  items: Record<
    SeasonMenuTargetKey,
    { index: string; label: string; meta: string }
  >;
}

export interface UiCopyEntry {
  headerBrand: string;
  headerBrandMobile: string;
  headerArchive: string;
  seasonMenu: SeasonMenuCopy;
  heroKicker: string;
  heroHeadline: string;
  heroHeadlineItalic: string;
  heroSub: string;
  canopyEntryCue: string;
  scrollCue: string;
  platingTelemetry: string;
  platingTitle: string;
  platingTitleItalic: string;
  platingBody: string;
  platingTemp: string;
  platingCta: string;
  storiesChapterTelemetry: string;
  storiesChapterHeadline: string;
  storiesChapterHeadlineItalic: string;
  storiesChapterCue: string;
  finaleTelemetry: string;
  finaleTitle: string;
  finaleTitleItalic: string;
  finaleSub: string;
  finaleCta: string;
  storiesMasthead: string;
  storiesCount: string;
  storiesCountShort: string;
  storyLabel: string;
  minRead: string;
  liveShotLabel: string;
  corridorMasthead: string;
  corridorHint: string;
  seasons: {
    summer: SeasonShowcaseCopy;
    autumn: SeasonShowcaseCopy;
    winter: SeasonShowcaseCopy;
  };
  seasonStrips: Record<SeasonKey, { masthead: string; hint: string }>;
  viewRecipe: string;
  viewRecipeShort: string;
  activeLabel: string;
  indexTriggerPrefix: string;
  indexDrawerTitle: string;
  closeEsc: string;
  searchPlaceholder: string;
  emptySearch: string;
  recipePrefix: string;
  plantBasedBadge: string;
  prepLabel: string;
  cookLabel: string;
  kcalUnit: string;
  culinaryNoteLabel: string;
  ingredientsLabel: string;
  preparationLabel: string;
  stepLabel: string;
  backToTop: string;
  categories: Record<DishCategoryFilter, string>;
}

export const UI_COPY: Record<Locale, UiCopyEntry> = {
  en: {
    headerBrand: '[ NEW NORMAL // VEGAN EDITORIAL ]',
    headerBrandMobile: '[ NEW NORMAL // VEGAN ]',
    headerArchive: '[ ARCHIVE: 1,000 ]',
    seasonMenu: {
      triggerAriaLabel: 'Open season navigation menu',
      navAriaLabel: 'Season navigation',
      activeSuffix: 'NOW',
      items: {
        intro: { index: '00', label: 'INTRO', meta: 'CANOPY GATE' },
        spring: { index: '01', label: 'SPRING', meta: 'UDON & BROTH' },
        summer: { index: '02', label: 'SUMMER', meta: 'MOSSY ISLAND' },
        autumn: { index: '03', label: 'AUTUMN', meta: 'MOONLIT TABLE' },
        winter: { index: '04', label: 'WINTER', meta: 'MULLED WINE' },
        fieldNotes: { index: '05', label: 'FIELD NOTES', meta: 'DAILY STORIES' },
      },
    },
    heroKicker: '[ ISSUE 014 // VEGETABLE UDON STUDY ]',
    heroHeadline: 'Hand-cut udon, botanical broth',
    heroHeadlineItalic: 'botanical broth',
    heroSub:
      'One hundred percent plant-based noodle composition suspended in shadow — hand-cut udon, shiitake mushroom, enoki bundles, flower-carved carrot, halved okra, and fresh greens over a blue-and-white ceramic bowl.',
    canopyEntryCue: '[ SCROLL TO EXPLORE THE GARDEN ↓ ]',
    scrollCue: '[ SCROLL TO PREPARE ]',
    platingTelemetry: '[ 01 // 320 KCAL • SHIITAKE & UDON ]',
    platingTitle: 'Vegetable Udon & Shiitake Broth',
    platingTitleItalic: 'Shiitake Broth',
    platingBody:
      'Dried shiitake, sweet daikon, and roasted carrot simmer gently into a clear amber dashi with quiet depth. Thick, bouncy hand-cut udon meets velvet mushroom caps, crisp enoki, flower-carved carrot, and halved green okra inside a blue-and-white porcelain bowl.',
    platingTemp: 'TEMP: 82°C // ZERO REFINED OIL',
    platingCta: '[ EXPLORE STORY ↓ ]',
    storiesChapterTelemetry: '[ 03 // CANOPY STUDY • BOTANICAL NOIR ]',
    storiesChapterHeadline: 'Still water, living moss and warm steam',
    storiesChapterHeadlineItalic: 'living moss',
    storiesChapterCue: '[ DESCEND TO PEDESTAL ↓ ]',
    finaleTelemetry: '[ ARCHIVE PRELUDE // 92 STUDIES AHEAD ↓ ]',
    finaleTitle: 'Served hot, photographed in stillness',
    finaleTitleItalic: 'in stillness',
    finaleSub:
      'Steam rises from the finished Vegetable Udon bowl before the dual-axis corridor opens into 92 plant-based studies.',
    finaleCta: '[ ENTER CORRIDOR ↓ ]',
    storiesMasthead: '[ FIELD NOTES // DAILY PLANT-BASED LIVING ]',
    storiesCount: '3 STORIES • WINTER ARCHIVE',
    storiesCountShort: 'STORIES',
    storyLabel: 'STORY',
    minRead: 'MIN READ',
    liveShotLabel: '[ LIVE SHOT ]',
    corridorMasthead: '[ STAGE 02 // DUAL-AXIS DISH CORRIDOR ]',
    corridorHint: 'SCROLL OR SELECT DISH TO INSPECT',
    seasons: {
      summer: {
        seasonTag: '[ SEASON 02 // SUMMER ]',
        phase1Tag: '[ 01 // SOLO ORBIT ]',
        phase2Tag: '[ 02 // ISLAND LANDING ]',
        phase3Tag: '[ 03 // FINAL ASCENT ]',
        title: 'Summer botanical bowl',
        italicKeyword: 'botanical',
        subtitle:
          'Golden mango, creamy hummus, red & white beans, purple & green kale, cherry tomatoes, crisp tortilla & lime descending onto a mossy stone island.',
        ingredientsTelemetry: 'MANGO · HUMMUS · BEANS · KALE · TOMATO · TORTILLA · LIME',
      },
      autumn: {
        seasonTag: '[ SEASON 03 // AUTUMN ]',
        phase1Tag: '[ 01 // PERSIMMON CANOPY ]',
        phase2Tag: '[ 02 // MOONLIT MEADOW ]',
        phase3Tag: '[ 03 // MEADOW HEARTH ]',
        title: 'Under the autumn moon',
        italicKeyword: 'autumn',
        subtitle:
          'Charred cedar pedestal, ripe persimmons, and fragrant wild herbs beneath the full moon.',
      },
      winter: {
        seasonTag: '[ SEASON 04 // WINTER ]',
        phase1Tag: '[ 01 // MULLED INFUSION ]',
        phase2Tag: '[ 02 // HEARTH LANDING ]',
        phase3Tag: '[ 03 // WINTER TABLE ]',
        title: 'Warmth, spice & mulled wine',
        italicKeyword: 'mulled',
        subtitle:
          'Red wine poured over orange slices, crisp apples, cinnamon bark, star anise, cloves & rosemary beside the rainy window and burning hearth.',
        ingredientsTelemetry: 'RED WINE · ORANGE · APPLE · CINNAMON · STAR ANISE · ROSEMARY',
      },
    },
    seasonStrips: {
      spring: {
        masthead: '[ SEASON 01 // SPRING DISH STRIP ]',
        hint: 'SCROLL OR SELECT SPRING DISH',
      },
      summer: {
        masthead: '[ SEASON 02 // SUMMER DISH STRIP ]',
        hint: 'SCROLL OR SELECT SUMMER DISH',
      },
      autumn: {
        masthead: '[ SEASON 03 // AUTUMN DISH STRIP ]',
        hint: 'SCROLL OR SELECT AUTUMN DISH',
      },
      winter: {
        masthead: '[ SEASON 04 // WINTER DISH STRIP ]',
        hint: 'SCROLL OR SELECT WINTER DISH',
      },
    },
    viewRecipe: '[ VIEW RECIPE → ]',
    viewRecipeShort: '[ RECIPE → ]',
    activeLabel: 'ACTIVE',
    indexTriggerPrefix: 'INDEX',
    indexDrawerTitle: '[ ARCHIVE INDEX // 92 PLANT-BASED STUDIES ]',
    closeEsc: '[ CLOSE ESC ]',
    searchPlaceholder: 'SEARCH INGREDIENT OR CODE...',
    emptySearch: 'NO MATCHING STUDIES IN ARCHIVE',
    recipePrefix: 'RECIPE',
    plantBasedBadge: '100% PLANT-BASED',
    prepLabel: 'PREP',
    cookLabel: 'COOK',
    kcalUnit: 'KCAL / SERVING',
    culinaryNoteLabel: '[ CULINARY NOTE ]',
    ingredientsLabel: '[ INGREDIENTS ]',
    preparationLabel: '[ PREPARATION ]',
    stepLabel: 'STEP',
    backToTop: '↑ BACK TO TOP',
    categories: {
      all: 'ALL',
      bowls: 'BOWLS',
      noodles: 'NOODLES',
      platters: 'PLATTERS',
      sweets: 'SWEETS',
    },
  },
  vi: {
    headerBrand: '[ NEW NORMAL // TẠP CHÍ THỰC VẬT ]',
    headerBrandMobile: '[ NEW NORMAL // VEGAN ]',
    headerArchive: '[ LƯU TRỮ: 1,000 ]',
    seasonMenu: {
      triggerAriaLabel: 'Mở menu chuyển mùa',
      navAriaLabel: 'Điều hướng các mùa',
      activeSuffix: 'HIỆN TẠI',
      items: {
        intro: { index: '00', label: 'MỞ ĐẦU', meta: 'CỔNG RỪNG' },
        spring: { index: '01', label: 'XUÂN', meta: 'MÌ UDON' },
        summer: { index: '02', label: 'HẠ', meta: 'ĐẢO RÊU' },
        autumn: { index: '03', label: 'THU', meta: 'BÀN TIỆC TRĂNG' },
        winter: { index: '04', label: 'ĐÔNG', meta: 'VANG NÓNG' },
        fieldNotes: { index: '05', label: 'GHI CHÉP', meta: 'CHUYỆN ĐỜI THƯỜNG' },
      },
    },
    heroKicker: '[ SỐ 014 // NGHIÊN CỨU MÌ UDON RAU CỦ ]',
    heroHeadline: 'Mì Udon, nước dùng thảo mộc',
    heroHeadlineItalic: 'thảo mộc',
    heroSub:
      'Bố cục thuần thực vật 100% giữa nền tối — sợi mì udon cắt tay, nấm đông cô, nấm kim châm, cà rốt tỉa hoa, đậu bắp xanh và rau tươi phía trên tô gốm hoa lam.',
    canopyEntryCue: '[ CUỘN ĐỂ KHÁM PHÁ KHU VƯỜN ↓ ]',
    scrollCue: '[ CUỘN ĐỂ BẮT ĐẦU ]',
    platingTelemetry: '[ 01 // 320 KCAL • NẤM ĐÔNG CÔ & UDON ]',
    platingTitle: 'Mì Udon Rau Củ & Nước Dùng Nấm Đông Cô',
    platingTitleItalic: 'Nấm Đông Cô',
    platingBody:
      'Nấm đông cô khô, củ cải trắng ngọt thanh và cà rốt nướng được ninh chậm thành nước dùng màu hổ phách trong vắt. Sợi udon dẻo dai hòa cùng nấm kim châm giòn nhẹ, cà rốt tỉa hoa và đậu bắp xanh cắt đôi trong tô sứ trắng vẽ hoa lam.',
    platingTemp: 'NHIỆT: 82°C // KHÔNG DẦU TINH LUYỆN',
    platingCta: '[ KHÁM PHÁ CÂU CHUYỆN ↓ ]',
    storiesChapterTelemetry: '[ 03 // TÁN RỪNG • NGHIÊN CỨU THỰC VẬT ]',
    storiesChapterHeadline: 'Nước lặng, rêu xanh và làn khói ấm',
    storiesChapterHeadlineItalic: 'rêu xanh',
    storiesChapterCue: '[ HẠ XUỐNG BỆ ĐÁ ↓ ]',
    finaleTelemetry: '[ KHÚC DẠO ĐẦU // 92 NGHIÊN CỨU PHÍA TRƯỚC ↓ ]',
    finaleTitle: 'Dùng nóng, lưu giữ trong tĩnh lặng',
    finaleTitleItalic: 'tĩnh lặng',
    finaleSub:
      'Làn khói mỏng bốc lên từ tô Mì Udon rau củ hoàn chỉnh trước khi mở ra hành lang 92 nghiên cứu ẩm thực thực vật.',
    finaleCta: '[ VÀO HÀNH LANG ↓ ]',
    storiesMasthead: '[ GHI CHÉP // LỐI SỐNG THỰC VẬT HÀNG NGÀY ]',
    storiesCount: '3 BÀI VIẾT • LƯU TRỮ MÙA ĐÔNG',
    storiesCountShort: 'BÀI VIẾT',
    storyLabel: 'BÀI',
    minRead: 'PHÚT ĐỌC',
    liveShotLabel: '[ GHI HÌNH ]',
    corridorMasthead: '[ PHẦN 02 // HÀNH LANG MÓN ĂN ]',
    corridorHint: 'CHỌN MÓN HOẶC CUỘN ĐỂ XEM CHI TIẾT',
    seasons: {
      summer: {
        seasonTag: '[ MÙA 02 // HẠ ]',
        phase1Tag: '[ 01 // QUỸ ĐẠO ĐƠN ]',
        phase2Tag: '[ 02 // ĐÁP ĐẢO RÊU ]',
        phase3Tag: '[ 03 // NÂNG BÁT HOÀN THIỆN ]',
        title: 'Bát thảo mộc mùa hạ',
        italicKeyword: 'thảo mộc',
        subtitle:
          'Xoài vàng, hummus mịn, đậu đỏ & trắng, cải xoăn tím & xanh, cà chua bi, bánh tortilla giòn và chanh tươi hạ cánh xuống đảo đá rêu.',
        ingredientsTelemetry: 'XOÀI · HUMMUS · ĐẬU · KALE · CÀ CHUA · TORTILLA · CHANH',
      },
      autumn: {
        seasonTag: '[ MÙA 03 // THU ]',
        phase1Tag: '[ 01 // TÁN HỒNG ĐÊM TRĂNG ]',
        phase2Tag: '[ 02 // ĐỒNG CỎ ÁNH TRĂNG ]',
        phase3Tag: '[ 03 // BÀN TIỆC ĐỒNG CỎ ]',
        title: 'Bàn tiệc mùa thu',
        italicKeyword: 'mùa thu',
        subtitle:
          'Đế gỗ trầm, hồng chín mọng và vườn thảo mộc tỏa hương dưới ánh trăng rằm.',
      },
      winter: {
        seasonTag: '[ MÙA 04 // ĐÔNG ]',
        phase1Tag: '[ 01 // RÓT RƯỢU & THẢO MỘC ]',
        phase2Tag: '[ 02 // HẠ CÁNH BÊN LÒ SƯỞI ]',
        phase3Tag: '[ 03 // BÀN TIỆC MÙA ĐÔNG ]',
        title: 'Hơi ấm, gia vị & rượu vang nóng',
        italicKeyword: 'vang nóng',
        subtitle:
          'Rượu vang đỏ rót vào nồi cùng cam vàng, táo giòn, vỏ quế, hoa hồi, đinh hương và hương thảo bên khung cửa mưa và bếp lửa ấm.',
        ingredientsTelemetry: 'VANG ĐỎ · CAM · TÁO · QUẾ · HOA HỒI · HƯƠNG THẢO',
      },
    },
    seasonStrips: {
      spring: {
        masthead: '[ MÙA 01 // DẢI MÓN MÙA XUÂN ]',
        hint: 'CUỘN HOẶC CHỌN MÓN XUÂN',
      },
      summer: {
        masthead: '[ MÙA 02 // DẢI MÓN MÙA HẠ ]',
        hint: 'CUỘN HOẶC CHỌN MÓN HẠ',
      },
      autumn: {
        masthead: '[ MÙA 03 // DẢI MÓN MÙA THU ]',
        hint: 'CUỘN HOẶC CHỌN MÓN THU',
      },
      winter: {
        masthead: '[ MÙA 04 // DẢI MÓN MÙA ĐÔNG ]',
        hint: 'CUỘN HOẶC CHỌN MÓN ĐÔNG',
      },
    },
    viewRecipe: '[ XEM CÔNG THỨC → ]',
    viewRecipeShort: '[ CÔNG THỨC → ]',
    activeLabel: 'ĐANG XEM',
    indexTriggerPrefix: 'MỤC LỤC',
    indexDrawerTitle: '[ MỤC LỤC // 92 NGHIÊN CỨU THỰC VẬT ]',
    closeEsc: '[ ĐÓNG ESC ]',
    searchPlaceholder: 'TÌM NGUYÊN LIỆU HOẶC MÃ MÓN...',
    emptySearch: 'KHÔNG TÌM THẤY MÓN PHÙ HỢP',
    recipePrefix: 'CÔNG THỨC',
    plantBasedBadge: '100% THỰC VẬT',
    prepLabel: 'SƠ CHẾ',
    cookLabel: 'NẤU',
    kcalUnit: 'KCAL / KHẨU PHẦN',
    culinaryNoteLabel: '[ GHI CHÚ BẾP ]',
    ingredientsLabel: '[ NGUYÊN LIỆU ]',
    preparationLabel: '[ CÁCH THỰC HIỆN ]',
    stepLabel: 'BƯỚC',
    backToTop: '↑ VỀ ĐẦU TRANG',
    categories: {
      all: 'TẤT CẢ',
      bowls: 'MÓN TÔ',
      noodles: 'MÌ & PHỞ',
      platters: 'ĐĨA TRÌNH BÀY',
      sweets: 'TRÁNG MIỆNG',
    },
  },
  zh: {
    headerBrand: '[ NEW NORMAL // 植物美学刊 ]',
    headerBrandMobile: '[ NEW NORMAL // VEGAN ]',
    headerArchive: '[ 档案: 1,000 ]',
    seasonMenu: {
      triggerAriaLabel: '打开四季导航菜单',
      navAriaLabel: '四季导航',
      activeSuffix: '当前',
      items: {
        intro: { index: '00', label: '序章', meta: '树冠入口' },
        spring: { index: '01', label: '春', meta: '手工乌冬' },
        summer: { index: '02', label: '夏', meta: '青苔石岛' },
        autumn: { index: '03', label: '秋', meta: '月下秋席' },
        winter: { index: '04', label: '冬', meta: '冬日热红酒' },
        fieldNotes: { index: '05', label: '田野笔记', meta: '日常故事' },
      },
    },
    heroKicker: '[ 第014期 // 蔬菜乌冬档案 ]',
    heroHeadline: '手工乌冬，草本高汤',
    heroHeadlineItalic: '草本高汤',
    heroSub:
      '浮现于暗影之中的 100% 植物性面食构图 — 手工乌冬面、香菇、金针菇、雕花胡萝卜、对半秋葵与鲜嫩时蔬，盛于青花瓷碗之上。',
    canopyEntryCue: '[ 向下滚动探索庭院 ↓ ]',
    scrollCue: '[ 向下滚动开始料理 ]',
    platingTelemetry: '[ 01 // 320 KCAL • 香菇 & 乌冬 ]',
    platingTitle: '蔬菜乌冬与香菇高汤',
    platingTitleItalic: '香菇高汤',
    platingBody:
      '干香菇、清甜白萝卜与烤胡萝卜小火慢熬出澄澈琥珀色高汤，静谧而富有层次。弹润的手工乌冬与天鹅绒般的香菇伞盖、爽脆金针菇、雕花胡萝卜和翠绿秋葵在青花瓷碗中悄然相融。',
    platingTemp: '温度: 82°C // 零精炼油',
    platingCta: '[ 探索故事 ↓ ]',
    storiesChapterTelemetry: '[ 03 // 树冠研究 • 暗调植物学 ]',
    storiesChapterHeadline: '静水、青苔与袅袅热气',
    storiesChapterHeadlineItalic: '青苔',
    storiesChapterCue: '[ 落于石台 ↓ ]',
    finaleTelemetry: '[ 档案序章 // 前方 92 项植物研究 ↓ ]',
    finaleTitle: '趁热呈上，定格于静谧之中',
    finaleTitleItalic: '静谧之中',
    finaleSub:
      '一碗完成的蔬菜乌冬升起袅袅轻烟，引出后方 92 项植物性饮食美学档案。',
    finaleCta: '[ 进入画廊 ↓ ]',
    storiesMasthead: '[ 田野笔记 // 日常植物生活 ]',
    storiesCount: '3 篇故事 • 冬日档案',
    storiesCountShort: '篇故事',
    storyLabel: '故事',
    minRead: '分钟阅读',
    liveShotLabel: '[ 实拍影像 ]',
    corridorMasthead: '[ 阶段 02 // 双轴菜品画廊 ]',
    corridorHint: '滚动或选择菜品查看详情',
    seasons: {
      summer: {
        seasonTag: '[ 季节 02 // 夏 ]',
        phase1Tag: '[ 01 // 独立环绕 ]',
        phase2Tag: '[ 02 // 落于苔岛 ]',
        phase3Tag: '[ 03 // 最终升起 ]',
        title: '夏日植萃钵',
        italicKeyword: '植萃',
        subtitle:
          '金黄芒果、绵密鹰嘴豆泥、红白芸豆、紫绿羽衣甘蓝、樱桃番茄、酥脆玉米饼与青柠缓缓落于青苔石岛之上。',
        ingredientsTelemetry: '芒果 · 鹰嘴豆泥 · 豆类 · 羽衣甘蓝 · 番茄 · 玉米饼 · 青柠',
      },
      autumn: {
        seasonTag: '[ 季节 03 // 秋 ]',
        phase1Tag: '[ 01 // 月下柿影 ]',
        phase2Tag: '[ 02 // 月光草甸 ]',
        phase3Tag: '[ 03 // 草甸秋席 ]',
        title: '秋月之下的盛宴',
        italicKeyword: '秋月',
        subtitle:
          '炭烧雪松木台、熟透秋柿与芬芳野香草，静卧于满月之下。',
      },
      winter: {
        seasonTag: '[ 季节 04 // 冬 ]',
        phase1Tag: '[ 01 // 热红酒浸润 ]',
        phase2Tag: '[ 02 // 炉畔落桌 ]',
        phase3Tag: '[ 03 // 冬日餐桌 ]',
        title: '暖意、香料与热红酒',
        italicKeyword: '热红酒',
        subtitle:
          '红酒倾入锅中，与甜橙片、脆苹果、肉桂皮、八角、丁香及迷迭香在雨窗与暖炉旁缓缓交融。',
        ingredientsTelemetry: '红酒 · 甜橙 · 苹果 · 肉桂 · 八角 · 迷迭香',
      },
    },
    seasonStrips: {
      spring: {
        masthead: '[ 季节 01 // 春季菜品卷 ]',
        hint: '滚动或选择春季菜品',
      },
      summer: {
        masthead: '[ 季节 02 // 夏季菜品卷 ]',
        hint: '滚动或选择夏季菜品',
      },
      autumn: {
        masthead: '[ 季节 03 // 秋季菜品卷 ]',
        hint: '滚动或选择秋季菜品',
      },
      winter: {
        masthead: '[ 季节 04 // 冬季菜品卷 ]',
        hint: '滚动或选择冬季菜品',
      },
    },
    viewRecipe: '[ 查看食谱 → ]',
    viewRecipeShort: '[ 食谱 → ]',
    activeLabel: '当前',
    indexTriggerPrefix: '索引',
    indexDrawerTitle: '[ 档案索引 // 92 项植物研究 ]',
    closeEsc: '[ 关闭 ESC ]',
    searchPlaceholder: '搜索食材或编号...',
    emptySearch: '档案中未找到匹配菜品',
    recipePrefix: '食谱',
    plantBasedBadge: '100% 植物基',
    prepLabel: '备菜',
    cookLabel: '烹调',
    kcalUnit: 'KCAL / 份',
    culinaryNoteLabel: '[ 主厨手记 ]',
    ingredientsLabel: '[ 食材 ]',
    preparationLabel: '[ 制作步骤 ]',
    stepLabel: '步骤',
    backToTop: '↑ 返回顶部',
    categories: {
      all: '全部',
      bowls: '碗装',
      noodles: '面食',
      platters: '拼盘',
      sweets: '甜品',
    },
  },
};
