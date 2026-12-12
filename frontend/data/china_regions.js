/* 全国 31 省主要城市离线编码与经纬度表，用于手动选区及 GPS 坐标反查省市 */

var CHINA_REGIONS_LIST = [
  {
    code: "110000",
    province: "北京市",
    shortName: "北京",
    cities: [
      { code: "110100", name: "北京市", lat: 39.9042, lng: 116.4074 }
    ]
  },
  {
    code: "120000",
    province: "天津市",
    shortName: "天津",
    cities: [
      { code: "120100", name: "天津市", lat: 39.0842, lng: 117.2010 }
    ]
  },
  {
    code: "130000",
    province: "河北省",
    shortName: "河北",
    cities: [
      { code: "130100", name: "石家庄市", lat: 38.0428, lng: 114.5149 },
      { code: "130200", name: "唐山市", lat: 39.6309, lng: 118.1802 },
      { code: "130400", name: "邯郸市", lat: 36.6256, lng: 114.5390 },
      { code: "130600", name: "保定市", lat: 38.8740, lng: 115.4646 }
    ]
  },
  {
    code: "140000",
    province: "山西省",
    shortName: "山西",
    cities: [
      { code: "140100", name: "太原市", lat: 37.8706, lng: 112.5489 },
      { code: "140200", name: "大同市", lat: 40.0768, lng: 113.3001 },
      { code: "140400", name: "长治市", lat: 36.1954, lng: 113.1163 }
    ]
  },
  {
    code: "150000",
    province: "内蒙古自治区",
    shortName: "内蒙古",
    cities: [
      { code: "150100", name: "呼和浩特市", lat: 40.8424, lng: 111.7492 },
      { code: "150200", name: "包头市", lat: 40.6574, lng: 109.8404 },
      { code: "150400", name: "赤峰市", lat: 42.2578, lng: 118.8869 }
    ]
  },
  {
    code: "210000",
    province: "辽宁省",
    shortName: "辽宁",
    cities: [
      { code: "210100", name: "沈阳市", lat: 41.8057, lng: 123.4315 },
      { code: "210200", name: "大连市", lat: 38.9140, lng: 121.6147 },
      { code: "210300", name: "鞍山市", lat: 41.1086, lng: 122.9946 }
    ]
  },
  {
    code: "220000",
    province: "吉林省",
    shortName: "吉林",
    cities: [
      { code: "220100", name: "长春市", lat: 43.8171, lng: 125.3235 },
      { code: "220200", name: "吉林市", lat: 43.8378, lng: 126.5496 }
    ]
  },
  {
    code: "230000",
    province: "黑龙江省",
    shortName: "黑龙江",
    cities: [
      { code: "230100", name: "哈尔滨市", lat: 45.8038, lng: 126.5350 },
      { code: "230200", name: "齐齐哈尔市", lat: 47.3543, lng: 123.9182 },
      { code: "230600", name: "大庆市", lat: 46.5876, lng: 125.1038 }
    ]
  },
  {
    code: "310000",
    province: "上海市",
    shortName: "上海",
    cities: [
      { code: "310100", name: "上海市", lat: 31.2304, lng: 121.4737 }
    ]
  },
  {
    code: "320000",
    province: "江苏省",
    shortName: "江苏",
    cities: [
      { code: "320100", name: "南京市", lat: 32.0603, lng: 118.7969 },
      { code: "320200", name: "无锡市", lat: 31.4912, lng: 120.3119 },
      { code: "320300", name: "徐州市", lat: 34.2058, lng: 117.2841 },
      { code: "320500", name: "苏州市", lat: 31.2989, lng: 120.5853 },
      { code: "320600", name: "南通市", lat: 31.9802, lng: 120.8943 }
    ]
  },
  {
    code: "330000",
    province: "浙江省",
    shortName: "浙江",
    cities: [
      { code: "330100", name: "杭州市", lat: 30.2741, lng: 120.1551 },
      { code: "330200", name: "宁波市", lat: 29.8683, lng: 121.5440 },
      { code: "330300", name: "温州市", lat: 27.9938, lng: 120.6994 },
      { code: "330600", name: "绍兴市", lat: 30.0298, lng: 120.5802 }
    ]
  },
  {
    code: "340000",
    province: "安徽省",
    shortName: "安徽",
    cities: [
      { code: "340100", name: "合肥市", lat: 31.8206, lng: 117.2272 },
      { code: "340200", name: "芜湖市", lat: 31.3529, lng: 118.4329 },
      { code: "340300", name: "蚌埠市", lat: 32.9163, lng: 117.3897 }
    ]
  },
  {
    code: "350000",
    province: "福建省",
    shortName: "福建",
    cities: [
      { code: "350100", name: "福州市", lat: 26.0745, lng: 119.2965 },
      { code: "350200", name: "厦门市", lat: 24.4798, lng: 118.0894 },
      { code: "350500", name: "泉州市", lat: 24.8741, lng: 118.6757 }
    ]
  },
  {
    code: "360000",
    province: "江西省",
    shortName: "江西",
    cities: [
      { code: "360100", name: "南昌市", lat: 28.6829, lng: 115.8582 },
      { code: "360400", name: "九江市", lat: 29.7051, lng: 116.0019 },
      { code: "360700", name: "赣州市", lat: 25.8318, lng: 114.9350 }
    ]
  },
  {
    code: "370000",
    province: "山东省",
    shortName: "山东",
    cities: [
      { code: "370100", name: "济南市", lat: 36.6512, lng: 117.1201 },
      { code: "370200", name: "青岛市", lat: 36.0671, lng: 120.3826 },
      { code: "370600", name: "烟台市", lat: 37.4638, lng: 121.4479 },
      { code: "370700", name: "潍坊市", lat: 36.7067, lng: 119.1618 },
      { code: "371300", name: "临沂市", lat: 35.1047, lng: 118.3564 }
    ]
  },
  {
    code: "410000",
    province: "河南省",
    shortName: "河南",
    cities: [
      { code: "410100", name: "郑州市", lat: 34.7466, lng: 113.6253 },
      { code: "410300", name: "洛阳市", lat: 34.6197, lng: 112.4540 },
      { code: "410700", name: "新乡市", lat: 35.3030, lng: 113.9268 },
      { code: "411300", name: "南阳市", lat: 32.9906, lng: 112.5283 }
    ]
  },
  {
    code: "420000",
    province: "湖北省",
    shortName: "湖北",
    cities: [
      { code: "420100", name: "武汉市", lat: 30.5931, lng: 114.3054 },
      { code: "420500", name: "宜昌市", lat: 30.6919, lng: 111.2865 },
      { code: "420600", name: "襄阳市", lat: 32.0090, lng: 112.1224 }
    ]
  },
  {
    code: "430000",
    province: "湖南省",
    shortName: "湖南",
    cities: [
      { code: "430100", name: "长沙市", lat: 28.2282, lng: 112.9388 },
      { code: "430200", name: "株洲市", lat: 27.8278, lng: 113.1338 },
      { code: "430400", name: "衡阳市", lat: 26.8938, lng: 112.5720 }
    ]
  },
  {
    code: "440000",
    province: "广东省",
    shortName: "广东",
    cities: [
      { code: "440100", name: "广州市", lat: 23.1291, lng: 113.2644 },
      { code: "440300", name: "深圳市", lat: 22.5431, lng: 114.0579 },
      { code: "440400", name: "珠海市", lat: 22.2710, lng: 113.5767 },
      { code: "440600", name: "佛山市", lat: 23.0215, lng: 113.1214 },
      { code: "441900", name: "东莞市", lat: 23.0205, lng: 113.7518 }
    ]
  },
  {
    code: "450000",
    province: "广西壮族自治区",
    shortName: "广西",
    cities: [
      { code: "450100", name: "南宁市", lat: 22.8170, lng: 108.3665 },
      { code: "450200", name: "柳州市", lat: 24.3255, lng: 109.4159 },
      { code: "450300", name: "桂林市", lat: 25.2736, lng: 110.2993 }
    ]
  },
  {
    code: "460000",
    province: "海南省",
    shortName: "海南",
    cities: [
      { code: "460100", name: "海口市", lat: 20.0440, lng: 110.1999 },
      { code: "460200", name: "三亚市", lat: 18.2528, lng: 109.5119 }
    ]
  },
  {
    code: "500000",
    province: "重庆市",
    shortName: "重庆",
    cities: [
      { code: "500100", name: "重庆市", lat: 29.5630, lng: 106.5516 }
    ]
  },
  {
    code: "510000",
    province: "四川省",
    shortName: "四川",
    cities: [
      { code: "510100", name: "成都市", lat: 30.6574, lng: 104.0659 },
      { code: "510700", name: "绵阳市", lat: 31.4675, lng: 104.6791 },
      { code: "511300", name: "南充市", lat: 30.8378, lng: 106.1107 }
    ]
  },
  {
    code: "520000",
    province: "贵州省",
    shortName: "贵州",
    cities: [
      { code: "520100", name: "贵阳市", lat: 26.6477, lng: 106.6302 },
      { code: "520300", name: "遵义市", lat: 27.7257, lng: 106.9274 }
    ]
  },
  {
    code: "530000",
    province: "云南省",
    shortName: "云南",
    cities: [
      { code: "530100", name: "昆明市", lat: 24.8801, lng: 102.8329 },
      { code: "530300", name: "曲靖市", lat: 25.4900, lng: 103.7962 },
      { code: "532900", name: "大理州", lat: 25.6065, lng: 100.2676 }
    ]
  },
  {
    code: "540000",
    province: "西藏自治区",
    shortName: "西藏",
    cities: [
      { code: "540100", name: "拉萨市", lat: 29.6525, lng: 91.1721 }
    ]
  },
  {
    code: "610000",
    province: "陕西省",
    shortName: "陕西",
    cities: [
      { code: "610100", name: "西安市", lat: 34.3416, lng: 108.9398 },
      { code: "610300", name: "宝鸡市", lat: 34.3619, lng: 107.2375 },
      { code: "610400", name: "咸阳市", lat: 34.3296, lng: 108.7090 }
    ]
  },
  {
    code: "620000",
    province: "甘肃省",
    shortName: "甘肃",
    cities: [
      { code: "620100", name: "兰州市", lat: 36.0611, lng: 103.8343 },
      { code: "620400", name: "白银市", lat: 36.5448, lng: 104.1389 }
    ]
  },
  {
    code: "630000",
    province: "青海省",
    shortName: "青海",
    cities: [
      { code: "630100", name: "西宁市", lat: 36.6171, lng: 101.7782 }
    ]
  },
  {
    code: "640000",
    province: "宁夏回族自治区",
    shortName: "宁夏",
    cities: [
      { code: "640100", name: "银川市", lat: 38.4872, lng: 106.2309 }
    ]
  },
  {
    code: "650000",
    province: "新疆维吾尔自治区",
    shortName: "新疆",
    cities: [
      { code: "650100", name: "乌鲁木齐市", lat: 43.8256, lng: 87.6168 },
      { code: "653100", name: "喀什地区", lat: 39.4704, lng: 75.9897 }
    ]
  }
];

/*
 * 根据省份全称或简称查找对应的省份条目
 * 参数 provinceName 为省份名称
 * 返回省份对象，找不到时默认返回第一项北京市
 */
function findChinaProvinceByName(provinceName) {
  var target = String(provinceName || "").trim();
  var idx = 0;
  for (idx = 0; idx < CHINA_REGIONS_LIST.length; idx = idx + 1) {
    var item = CHINA_REGIONS_LIST[idx];
    if (item.province === target || item.shortName === target) {
      return item;
    }
  }
  return CHINA_REGIONS_LIST[0];
}

/*
 * 按关键词模糊搜索省市条目，供用户设置页面内嵌搜索框使用
 * 参数 keyword 为用户输入的省名或城市名片段
 * 返回最多 18 条省市组合对象数组
 */
function searchChinaRegionsByKeyword(keyword) {
  var clean = String(keyword || "").trim();
  if (clean.length === 0) {
    return [];
  }
  var matches = [];
  var pIdx = 0;
  for (pIdx = 0; pIdx < CHINA_REGIONS_LIST.length; pIdx = pIdx + 1) {
    var provItem = CHINA_REGIONS_LIST[pIdx];
    var provMatched = provItem.province.indexOf(clean) >= 0 || provItem.shortName.indexOf(clean) >= 0;
    var cIdx = 0;
    for (cIdx = 0; cIdx < provItem.cities.length; cIdx = cIdx + 1) {
      var cityItem = provItem.cities[cIdx];
      if (provMatched || cityItem.name.indexOf(clean) >= 0) {
        matches.push({
          province: provItem.province,
          shortProvince: provItem.shortName,
          city: cityItem.name,
          code: cityItem.code
        });
        if (matches.length >= 18) {
          return matches;
        }
      }
    }
  }
  return matches;
}

/*
 * 根据设备经纬度匹配最近的国内城市与所属省份（无需第三方地图密钥）
 * 参数 latitude 为纬度，longitude 为经度
 * 返回包含 province、city 与 code 的地区对象
 */
function findNearestChinaRegion(latitude, longitude) {
  var lat = Number(latitude);
  var lng = Number(longitude);
  var bestRegion = {
    province: CHINA_REGIONS_LIST[0].province,
    city: CHINA_REGIONS_LIST[0].cities[0].name,
    code: CHINA_REGIONS_LIST[0].cities[0].code
  };
  if (isNaN(lat) || isNaN(lng)) {
    return bestRegion;
  }

  var scaleLng = Math.cos(lat * Math.PI / 180);
  var bestDistSq = 999999999;
  var pIdx = 0;
  for (pIdx = 0; pIdx < CHINA_REGIONS_LIST.length; pIdx = pIdx + 1) {
    var provItem = CHINA_REGIONS_LIST[pIdx];
    var cIdx = 0;
    for (cIdx = 0; cIdx < provItem.cities.length; cIdx = cIdx + 1) {
      var cityItem = provItem.cities[cIdx];
      var deltaLat = lat - cityItem.lat;
      var deltaLng = (lng - cityItem.lng) * scaleLng;
      var distSq = deltaLat * deltaLat + deltaLng * deltaLng;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestRegion = {
          province: provItem.province,
          city: cityItem.name,
          code: cityItem.code
        };
      }
    }
  }
  return bestRegion;
}
