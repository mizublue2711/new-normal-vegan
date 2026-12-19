import type { DishCategoryFilter, Locale } from '@/types/editorial';

export const HERO_INGREDIENT_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrARFoIQXfEp7ime7hDOLLlt4M1ZcZkt-19AmEEwhdjpmUPj7BzATjjHJMAWVigMpKeDJiNNnakuJW0k4anR9W_dEQU2F--wWAz_Jcb7akovkJQIaXachNzKIqoImIOi7xG-yQZ4DBfEMLtfHozVR1tJrf2CD99PXC0rwHeyf4Db0tf08TFKN2GY2CqWD4fvzxtEWbXjrYnxY_ngLvAPuhxswV8dCw9ICzFyY7GHThmDLMAS0MrrhNnDeicEiixEL5q_RDczZUq2';

export const PLATING_STAGE_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrBkTez-40cDnkB9gVhxew06aG02yQMXflJXd6WWY-ANZfichZ8G4at3ITVOdpCcxDMETu4yWZQz1Z_tN5e0cxnrLbds-xJ1qbti3hC0C17MNzRHkyvN1TI6bO3gXTqLEW_Jp6uNYL6MhbjVAZ08276lwJYZ_5tLRNh51TwiV76hEUz8L2nmVp8wOOhGfRXm_n4Vfar08g7T_tujyWf3UjWexMsqOSgKzczzSiPELLfW8CYDumkdO9GsgVlG';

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
    scrollCue: string;
    platingTelemetry: string;
    platingTitle: string;
    platingTitleItalic: string;
    platingBody: string;
    platingTemp: string;
    platingCta: string;
    storiesMasthead: string;
    storiesCount: string;
    storyLabel: string;
    minRead: string;
    liveShotLabel: string;
    corridorMasthead: string;
    corridorHint: string;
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
    heroKicker: '[ ISSUE 014 // WINTER BOTANICAL ARCHIVE ]',
    heroHeadline: 'Quiet stillness of botanical cuisine',
    heroHeadlineItalic: 'botanical',
    heroSub:
      'One hundred percent plant-based compositions photographed in darkness, where roasted roots, wild mushrooms, and living herbs emerge from shadow.',
    scrollCue: '[ SCROLL TO PREPARE ]',
    platingTelemetry: '[ 01 // 320 KCAL • 100% PLANT-BASED ]',
    platingTitle: 'Crimson Broth & Lotus Medallions',
    platingTitleItalic: 'Lotus Medallions',
    platingBody:
      'Before a single herb touches the rim, roasted star anise and charred ginger steep for four hours in mountain spring water. Crisp turmeric-stained lotus root and sweet basil arrive last, preserving the quiet tension between heat and raw botanical crunch.',
    platingTemp: 'TEMP: 78°C // NO REFINED OIL',
    platingCta: '[ EXPLORE STORY ↓ ]',
    storiesMasthead: '[ FIELD NOTES // DAILY PLANT-BASED LIVING ]',
    storiesCount: '3 STORIES • WINTER ARCHIVE',
    storyLabel: 'STORY',
    minRead: 'MIN READ',
    liveShotLabel: '[ LIVE SHOT ]',
    corridorMasthead: '[ STAGE 02 // DUAL-AXIS DISH CORRIDOR ]',
    corridorHint: 'SCROLL OR SELECT DISH TO INSPECT',
    viewRecipe: '[ VIEW RECIPE → ]',
    viewRecipeShort: '[ RECIPE → ]',
    activeLabel: 'ACTIVE',
    indexTriggerPrefix: 'INDEX',
    indexDrawerTitle: '[ ARCHIVE INDEX // 180 PLANT-BASED STUDIES ]',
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
    heroKicker: '[ SỐ 014 // LƯU TRỮ ẨM THỰC THỰC VẬT ]',
    heroHeadline: 'Nấm truffle đen áp chảo cùng lá xô thơm',
    heroHeadlineItalic: 'cùng lá xô thơm',
    heroSub:
      'Những món ăn thuần thực vật 100% được ghi lại trong tĩnh lặng, nơi rễ củ nướng, nấm rừng và thảo mộc tươi bừng sáng giữa nền tối.',
    scrollCue: '[ CUỘN ĐỂ BẮT ĐẦU ]',
    platingTelemetry: '[ 01 // 320 KCAL • 100% THỰC VẬT ]',
    platingTitle: 'Nước Dùng Hồi Quế & Ngó Sen Vàng',
    platingTitleItalic: 'Ngó Sen Vàng',
    platingBody:
      'Trước khi lá húng quế chạm miệng bát, hoa hồi nướng và gừng cháy cạnh được ủ suốt bốn giờ trong nước suối mát. Củ sen giòn ướp nghệ và nấm đông cô giữ trọn sự cân bằng giữa vị ấm nồng và độ tươi mộc mạc.',
    platingTemp: 'NHIỆT: 78°C // KHÔNG DẦU TINH LUYỆN',
    platingCta: '[ KHÁM PHÁ CÂU CHUYỆN ↓ ]',
    storiesMasthead: '[ GHI CHÉP // LỐI SỐNG THỰC VẬT HÀNG NGÀY ]',
    storiesCount: '3 BÀI VIẾT • LƯU TRỮ MÙA ĐÔNG',
    storyLabel: 'BÀI',
    minRead: 'PHÚT ĐỌC',
    liveShotLabel: '[ GHI HÌNH ]',
    corridorMasthead: '[ PHẦN 02 // HÀNH LANG MÓN ĂN ]',
    corridorHint: 'CHỌN MÓN HOẶC CUỘN ĐỂ XEM CHI TIẾT',
    viewRecipe: '[ XEM CÔNG THỨC → ]',
    viewRecipeShort: '[ CÔNG THỨC → ]',
    activeLabel: 'ĐANG XEM',
    indexTriggerPrefix: 'MỤC LỤC',
    indexDrawerTitle: '[ MỤC LỤC // 180 NGHIÊN CỨU THỰC VẬT ]',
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
    heroKicker: '[ 제014호 // 겨울 식물성 미식 아카이브 ]',
    heroHeadline: '식물성 미식의 고요한 정적',
    heroHeadlineItalic: '고요한 정적',
    heroSub:
      '어둠 속에서 빛을 드러내는 100% 식물성 요리. 구운 뿌리채소와 야생 버섯, 살아 있는 허브의 결을 고요하게 기록합니다.',
    scrollCue: '[ 스크롤하여 조리 시작 ]',
    platingTelemetry: '[ 01 // 320 KCAL • 100% 식물성 ]',
    platingTitle: '홍국 육수와 연근 메달리온',
    platingTitleItalic: '연근 메달리온',
    platingBody:
      '바질 잎이 그릇 가장자리에 닿기 전, 구운 팔각과 생강이 맑은 물에 네 시간 동안 우러납니다. 강황으로 물든 아삭한 연근과 표고버섯이 마지막에 더해져 온기와 생동감의 균형을 이룹니다.',
    platingTemp: '온도: 78°C // 무정제 오일',
    platingCta: '[ 스토리 탐색 ↓ ]',
    storiesMasthead: '[ 필드 노트 // 데일리 비건 라이프 ]',
    storiesCount: '3개 스토리 • 겨울 아카이브',
    storyLabel: '스토리',
    minRead: '분 읽기',
    liveShotLabel: '[ 라이브 샷 ]',
    corridorMasthead: '[ 스테이지 02 // 디쉬 코리도어 ]',
    corridorHint: '스크롤하거나 요리를 선택해 확인하세요',
    viewRecipe: '[ 레시피 보기 → ]',
    viewRecipeShort: '[ 레시피 → ]',
    activeLabel: '선택됨',
    indexTriggerPrefix: '인덱스',
    indexDrawerTitle: '[ 아카이브 인덱스 // 180개 식물성 연구 ]',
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
