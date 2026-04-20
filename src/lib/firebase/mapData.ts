export type MapCategory = "Restaurant" | "Attraction";

export interface MapMarker {
    id: string;
    name: string;
    position: [number, number];
    type: "spot" | "store";
    category: MapCategory;
    description?: string;
    coupon?: string;
    address?: string;
    phone?: string;
    image?: string;
}

export const INITIAL_MAP_DATA: MapMarker[] = [
    {
        id: "hotel-center",
        name: "전주관광호텔",
        position: [35.817398, 127.144295],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 전주객사5길 44-5",
        description: "전주 객사 중심에 위치한 HARMONY 그룹의 전주관광호텔입니다."
    },
    {
        id: "store-dessert39",
        name: "Dessert 39",
        position: [35.821007, 127.1451245],
        type: "store",
        category: "Restaurant",
        address: "전북 전주시 완산구 전주객사5길 30-1",
        description: "프리미엄 디저트 카페"
    },
    {
        id: "store-bodram",
        name: "보드람치킨",
        position: [35.8349761, 127.1200642],
        type: "store",
        category: "Restaurant",
        address: "전북 전주시 완산구 새터로 120",
        description: "오리지널 프라이드치킨 전문점"
    },
    {
        id: "spot-1",
        name: "전주 한옥마을",
        position: [35.8157926, 127.1549967],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 기린대로 99",
        description: "한국의 전통을 간직한 전주의 대표 관광지입니다."
    },
    {
        id: "spot-2",
        name: "경기전",
        position: [35.8153652, 127.1511995],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 태조로 44",
        description: "조선 태조 이성계의 어진(초상화)을 봉안한 곳입니다."
    },
    {
        id: "spot-3",
        name: "전동성당",
        position: [35.8149886, 127.1516394],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 태조로 51",
        description: "호남 지역의 서양식 근대 건축물입니다."
    },
    {
        id: "spot-4",
        name: "오목대",
        position: [35.8131, 127.1551],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 기린대로 55",
        description: "한옥마을을 한눈에 내려다볼 수 있는 정자입니다."
    },
    {
        id: "spot-5",
        name: "풍남문",
        position: [35.8140952, 127.1464478],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 풍남문3길 1",
        description: "전주부성의 남쪽 성문입니다."
    },
    {
        id: "spot-6",
        name: "자만벽화마을",
        position: [35.8131377, 127.1611794],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 교동",
        description: "아름다운 벽화로 가득한 언덕 마을입니다."
    },
    {
        id: "spot-7",
        name: "전주향교",
        position: [35.8115818, 127.1507953],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 향교길 139",
        description: "조선 시대 교육 기관입니다."
    },
    {
        id: "spot-8",
        name: "남부시장",
        position: [35.8125708, 127.1477763],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 풍남문1길 19-3",
        description: "순대와 야시장으로 유명한 시장입니다."
    },
    {
        id: "spot-9",
        name: "덕진공원",
        position: [35.8454, 127.1247],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 권삼득로 390",
        description: "여름철 연꽃이 장관을 이루는 공원입니다."
    },
    {
        id: "spot-10",
        name: "전주동물원",
        position: [35.8583563, 127.1444873],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 소리로 68",
        description: "어린이들의 훌륭한 쉼터입니다."
    },
    {
        id: "spot-11",
        name: "전주수목원",
        position: [35.8704438, 127.0537804],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 번영로 462-45",
        description: "한국도로공사가 운영하는 무료 수목원입니다."
    },
    {
        id: "spot-12",
        name: "전주역",
        position: [35.8500537, 127.1623649],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 동부대로 680",
        description: "한옥 양식으로 지어진 아름다운 역사입니다."
    },
    {
        id: "spot-13",
        name: "전주객사",
        position: [35.818438, 127.1463119],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 충경로 59",
        description: "조선 시대 국왕의 위패를 봉안하고 지방관이 예를 올리던 건물입니다."
    },
    {
        id: "spot-14",
        name: "전라감영",
        position: [35.8161427, 127.1470804],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 전라감영로 55",
        description: "전라도 지역을 관할하던 지방 행정기관입니다."
    },
    {
        id: "spot-15",
        name: "한벽당",
        position: [35.8128513, 127.1439048],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 전주천동로 20",
        description: "전주천 변의 아름다운 정자입니다."
    },
    {
        id: "spot-16",
        name: "국립무형유산원",
        position: [35.8096969, 127.1515448],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 서학로 95",
        description: "무형문화유산의 보존·공연을 위한 기관입니다."
    },
    {
        id: "spot-17",
        name: "서학동 예술마을",
        position: [35.8060, 127.1508],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 서학로",
        description: "예술가들이 함께 사는 조용한 마을입니다."
    },
    {
        id: "spot-18",
        name: "전주난장",
        position: [35.8184511, 127.1508633],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 동문길 33-20",
        description: "70~80년대 레트로 감성을 체험할 수 있는 공간입니다."
    },
    {
        id: "spot-19",
        name: "최명희문학관",
        position: [35.816355, 127.1516003],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 최명희길 20",
        description: "소설 '혼불'의 작가 최명희를 기념하는 문학관입니다."
    },
    {
        id: "spot-20",
        name: "교동아트센터",
        position: [35.8161, 127.1523],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 최명희길 25",
        description: "전통과 현대 예술이 만나는 공간입니다."
    },
    {
        id: "spot-21",
        name: "전주공예품전시관",
        position: [35.8148, 127.1505],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 태조로 15",
        description: "고품질 공예품의 전시 및 판매 공간입니다."
    },
    {
        id: "spot-22",
        name: "전주부채문화관",
        position: [35.8180351, 127.1506425],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 경기전길 93",
        description: "전주 부채의 역사와 가치를 보여주는 문화관입니다."
    },
    {
        id: "spot-23",
        name: "승광재",
        position: [35.8165, 127.1519],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 최명희길 28",
        description: "고종황제의 손자가 거주했던 한옥입니다."
    },
    {
        id: "spot-24",
        name: "전주영화의 거리",
        position: [35.8201697, 127.1428285],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 고사동",
        description: "전주국제영화제가 열리는 거리입니다."
    },
    {
        id: "spot-25",
        name: "다가공원",
        position: [35.8136, 127.1428],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 전주천동로 231",
        description: "전주천을 내려다볼 수 있는 도심 공원입니다."
    },
    {
        id: "spot-26",
        name: "완산공원 꽃동산",
        position: [35.808, 127.142],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 공원길 15",
        description: "봄이면 벚꽃과 철쭉이 만발하는 공원입니다."
    },
    {
        id: "spot-27",
        name: "건지산",
        position: [35.8453902, 127.120717],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 덕진동",
        description: "울창한 편백나무 숲길 산책로입니다."
    },
    {
        id: "spot-28",
        name: "가련산",
        position: [35.8450, 127.1175],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 덕진동",
        description: "도심 속 조용한 숲길입니다."
    },
    {
        id: "spot-29",
        name: "아중저수지",
        position: [35.825, 127.185],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 우아동",
        description: "아름다운 야경을 자랑하는 수변 산책로입니다."
    },
    {
        id: "spot-30",
        name: "모악산",
        position: [35.75, 127.08],
        type: "spot",
        category: "Attraction",
        address: "전라북도 완주군/전주시",
        description: "전북의 명산으로 불리는 유명한 등산 명소입니다."
    },
    {
        id: "spot-31",
        name: "국립전주박물관",
        position: [35.7922383, 127.0763063],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 쑥고개로 249",
        description: "전주의 역사 유물을 보존하는 박물관입니다."
    },
    {
        id: "spot-32",
        name: "전주역사박물관",
        position: [35.8012213, 127.0931849],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 쑥고개로 259",
        description: "전주의 근·현대사를 기록하는 박물관입니다."
    },
    {
        id: "spot-33",
        name: "팔복예술공장",
        position: [35.8594146, 127.1006038],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 구렛들1길 46",
        description: "공장이 예술 공간으로 재탄생한 곳입니다."
    },
    {
        id: "spot-34",
        name: "전주시립도서관 꽃심",
        position: [35.8076954, 127.1216437],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 백제대로 306",
        description: "MZ세대의 아지트 '우주로 1216'이 있는 곳입니다."
    },
    {
        id: "spot-35",
        name: "전북도립 소리문화의전당",
        position: [35.8518, 127.1448],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 소리로 31",
        description: "대규모 복합 문화예술 공연장입니다."
    },
    {
        id: "spot-36",
        name: "삼천동 막걸리골목",
        position: [35.7977941, 127.1228763],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 검암산로",
        description: "전주의 넉넉한 인심을 느낄 수 있는 막걸리 골목입니다."
    },
    {
        id: "spot-37",
        name: "전주중앙시장",
        position: [35.8239872, 127.1410764],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 태평3길 70",
        description: "전통 맛을 간직한 도심 시장입니다."
    },
    {
        id: "spot-38",
        name: "동문길60",
        position: [35.8181, 127.1502],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 동문길 60",
        description: "헌책방과 예술이 공존하는 거리입니다."
    },
    {
        id: "spot-39",
        name: "개객리단길",
        position: [35.8185, 127.1415],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 다가동",
        description: "MZ세대가 모이는 힙한 거리입니다."
    },
    {
        id: "spot-40",
        name: "웨리단길",
        position: [35.8183, 127.1416],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 전라감영로",
        description: "레트로 가게와 카페가 즐비한 거리입니다."
    },
    {
        id: "spot-41",
        name: "전주대학교",
        position: [35.8127648, 127.089518],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 천잠로 303",
        description: "전주 최고의 캠퍼스 뷰를 자랑합니다."
    },
    {
        id: "spot-42",
        name: "전북대학교",
        position: [35.8466752, 127.1337209],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 덕진구 백제대로 567",
        description: "한옥 정문이 있는 대규모 캠퍼스입니다."
    },
    {
        id: "spot-43",
        name: "전주비전대학교",
        position: [35.7951684, 127.1043307],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 천잠로 235",
        description: "한옥마을 너머로 보이는 대학가입니다."
    },
    {
        id: "spot-44",
        name: "한옥마을 둘레길",
        position: [35.8131377, 127.1611794],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 교동",
        description: "한옥마을을 내려다보며 걷는 산책 코스입니다."
    },
    {
        id: "spot-45",
        name: "치명자산 성지",
        position: [35.7942534, 127.1743084],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 대성동",
        description: "순교자들의 안식처이자 전망대입니다."
    },
    {
        id: "spot-46",
        name: "색장방앗간",
        position: [35.795, 127.185],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 원색장길 2-15",
        description: "오래된 방앗간을 개조한 카페입니다."
    },
    {
        id: "spot-47",
        name: "평화동 꽃밭",
        position: [35.7833009, 127.1273456],
        type: "spot",
        category: "Attraction",
        address: "전북 전주시 완산구 평화동",
        description: "사계절 꽃이 피어나는 동네 산책로입니다."
    },
    {
        id: "spot-48",
        name: "완산칠봉 삼나무길",
        position: [35.8085, 127.1350],
        type: "spot",
        category: "Attraction",
        address: "전주시 완산구",
        description: "피톤치드가 가득한 삼나무 숲길입니다."
    },
    {
        id: "spot-49",
        name: "곤지산 역사유적",
        position: [35.8115, 127.1410],
        type: "spot",
        category: "Attraction",
        address: "전주시 완산구",
        description: "역사의 숨결이 느껴지는 공원입니다."
    },
    {
        id: "spot-50",
        name: "전주천 산책로",
        position: [35.8135, 127.1510],
        type: "spot",
        category: "Attraction",
        address: "전주시 완산구",
        description: "전주 시민들의 휴식처입니다."
    },
    {
        id: "spot-51",
        name: "삼천 산책로",
        position: [35.7955, 127.1185],
        type: "spot",
        category: "Attraction",
        address: "전주시 완산구",
        description: "냇물 소리를 들으며 걷는 길입니다."
    },
    {
        id: "spot-52",
        name: "한국집 (전주비빔밥)",
        position: [35.8165984, 127.1481483],
        type: "spot",
        category: "Restaurant",
        address: "전북 전주시 완산구 어진길 119",
        description: "70년 전통의 유명 비빔밥 전문점입니다."
    },
    {
        id: "spot-53",
        name: "삼백집 (콩나물국밥)",
        position: [35.8179548, 127.141104],
        type: "spot",
        category: "Restaurant",
        address: "전북 전주시 완산구 전주객사2길 22",
        description: "깔끔한 맛의 콩나물국밥 원조집입니다."
    },
    {
        id: "spot-54",
        name: "현대옥 본점",
        position: [35.8188, 127.1147],
        type: "spot",
        category: "Restaurant",
        address: "전주시 완산구 중화산동",
        description: "원조 전주 남부시장식 콩나물국밥입니다."
    },
    {
        id: "spot-55",
        name: "전주 왱이집",
        position: [35.818311, 127.1491851],
        type: "spot",
        category: "Restaurant",
        address: "전북 전주시 완산구 동문길 88",
        description: "수란과 모주가 일품인 전통 주막입니다."
    }
];
