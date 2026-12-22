import type { DishCategoryFilter, Locale, SeasonKey } from '@/types/editorial';

export const HERO_INGREDIENT_IMAGE = '/frames/loop_360/frame_0001.webp';

export const PLATING_STAGE_IMAGE = '/frames/motion_end/frame_0001.webp';

export const UI_COPY: Record<
  Locale,
  {
    headerBrand: string;
    headerBrandMobile: string;
    headerArchive: string;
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
    storyLabel: string;
    minRead: string;
    liveShotLabel: string;
    corridorMasthead: string;
    corridorHint: string;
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
> = {
  en: {
    headerBrand: '[ NEW NORMAL // VEGAN EDITORIAL ]',
    headerBrandMobile: '[ NEW NORMAL // VEGAN ]',
    headerArchive: '[ ARCHIVE: 1,000 ]',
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
    storyLabel: 'STORY',
    minRead: 'MIN READ',
    liveShotLabel: '[ LIVE SHOT ]',
    corridorMasthead: '[ STAGE 02 // DUAL-AXIS DISH CORRIDOR ]',
    corridorHint: 'SCROLL OR SELECT DISH TO INSPECT',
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
    prepLabel: 'PREP',
    cookLabel: 'COOK',
    kcalUnit: 'KCAL / SERVING',
    culinaryNoteLabel: '[ CULINARY NOTE ]',
    ingredientsLabel: '[ INGREDIENTS ]',
    preparationLabel: '[ PREPARATION ]',
    stepLabel: 'STEP',
    backToTop: '[ ↑ BACK TO TOP ]',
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
    storyLabel: 'BÀI',
    minRead: 'PHÚT ĐỌC',
    liveShotLabel: '[ GHI HÌNH ]',
    corridorMasthead: '[ PHẦN 02 // HÀNH LANG MÓN ĂN ]',
    corridorHint: 'CHỌN MÓN HOẶC CUỘN ĐỂ XEM CHI TIẾT',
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
    prepLabel: 'SƠ CHẾ',
    cookLabel: 'NẤU',
    kcalUnit: 'KCAL / KHẨU PHẦN',
    culinaryNoteLabel: '[ GHI CHÚ BẾP ]',
    ingredientsLabel: '[ NGUYÊN LIỆU ]',
    preparationLabel: '[ CÁCH THỰC HIỆN ]',
    stepLabel: 'BƯỚC',
    backToTop: '[ ↑ VỀ ĐẦU TRANG ]',
    categories: {
      all: 'TẤT CẢ',
      bowls: 'MÓN TÔ',
      noodles: 'MÌ & PHỞ',
      platters: 'ĐĨA TRÌNH BÀY',
      sweets: 'TRÁNG MIỆNG',
    },
  },
  ko: {
    headerBrand: '[ NEW NORMAL // 비건 에디토리얼 ]',
    headerBrandMobile: '[ NEW NORMAL // VEGAN ]',
    headerArchive: '[ 아카이브: 1,000 ]',
    heroKicker: '[ 제014호 // 채소 우동 아카이브 ]',
    heroHeadline: '수타 우동, 호박빛 채수',
    heroHeadlineItalic: '호박빛 채수',
    heroSub:
      '어둠 속에 떠오르는 100% 식물성 면 요리 — 수타 우동면, 표고버섯, 팽이버섯, 꽃당근, 반으로 가른 오크라, 신선한 잎채소가 청화 백자 그릇 위에 담깁니다.',
    canopyEntryCue: '[ 스크롤하여 정원 탐험하기 ↓ ]',
    scrollCue: '[ 스크롤하여 조리 시작 ]',
    platingTelemetry: '[ 01 // 320 KCAL • 표고 & 우동 ]',
    platingTitle: '채소 우동과 표고 채수 육수',
    platingTitleItalic: '표고 채수 육수',
    platingBody:
      '건표고버섯과 달큰한 무, 구운 당근을 은은하게 우려내 맑은 호박빛 채수를 완성했습니다. 쫄깃한 수타 우동면 위로 표고버섯, 팽이버섯, 꽃모양 당근, 푸른 오크라가 청화 백자 그릇 안에서 고요한 조화를 이룹니다.',
    platingTemp: '온도: 82°C // 무정제 오일',
    platingCta: '[ 스토리 탐색 ↓ ]',
    storiesChapterTelemetry: '[ 03 // 캐노피 연구 • 보태니컬 누아르 ]',
    storiesChapterHeadline: '고요한 물결, 푸른 이끼와 따뜻한 김',
    storiesChapterHeadlineItalic: '푸른 이끼와',
    storiesChapterCue: '[ 석대 위로 안착 ↓ ]',
    finaleTelemetry: '[ 아카이브 프렐류드 // 92개 연구 대기 중 ↓ ]',
    finaleTitle: '따뜻한 김과 함께, 고요한 완성',
    finaleTitleItalic: '고요한 완성',
    finaleSub:
      '완성된 채소 우동 위로 피어오르는 김이 92개 식물성 미식 아카이브로 이어집니다.',
    finaleCta: '[ 코리도어 진입 ↓ ]',
    storiesMasthead: '[ 필드 노트 // 데일리 비건 라이프 ]',
    storiesCount: '3개 스토리 • 겨울 아카이브',
    storyLabel: '스토리',
    minRead: '분 읽기',
    liveShotLabel: '[ 라이브 샷 ]',
    corridorMasthead: '[ 스테이지 02 // 디쉬 코리도어 ]',
    corridorHint: '스크롤하거나 요리를 선택해 확인하세요',
    seasonStrips: {
      spring: {
        masthead: '[ 계절 01 // 봄 디시 스트립 ]',
        hint: '스크롤하거나 봄 요리를 선택하세요',
      },
      summer: {
        masthead: '[ 계절 02 // 여름 디시 스트립 ]',
        hint: '스크롤하거나 여름 요리를 선택하세요',
      },
      autumn: {
        masthead: '[ 계절 03 // 가을 디시 스트립 ]',
        hint: '스크롤하거나 가을 요리를 선택하세요',
      },
      winter: {
        masthead: '[ 계절 04 // 겨울 디시 스트립 ]',
        hint: '스크롤하거나 겨울 요리를 선택하세요',
      },
    },
    viewRecipe: '[ 레시피 보기 → ]',
    viewRecipeShort: '[ 레시피 → ]',
    activeLabel: '선택됨',
    indexTriggerPrefix: '인덱스',
    indexDrawerTitle: '[ 아카이브 인덱스 // 92개 식물성 연구 ]',
    closeEsc: '[ 닫기 ESC ]',
    searchPlaceholder: '재료 또는 코드 검색...',
    emptySearch: '검색 결과가 없습니다',
    recipePrefix: '레시피',
    prepLabel: '손질',
    cookLabel: '조리',
    kcalUnit: 'KCAL / 1인분',
    culinaryNoteLabel: '[ 셰프 노트 ]',
    ingredientsLabel: '[ 재료 ]',
    preparationLabel: '[ 조리 과정 ]',
    stepLabel: '단계',
    backToTop: '[ ↑ 맨 위로 ]',
    categories: {
      all: '전체',
      bowls: '보울',
      noodles: '면 요리',
      platters: '플래터',
      sweets: '디저트',
    },
  },
};
