export interface AreaInfo {
  name: string;
  pinCode: string;
  latitude: number;
  longitude: number;
}

export interface DistrictInfo {
  name: string;
  areas: AreaInfo[];
}

export const INDIAN_STATES: string[] = [
  'Tamil Nadu',
  'Kerala',
  'Karnataka',
  'Andhra Pradesh',
  'Telangana',
  'Puducherry',
  'Maharashtra',
  'Delhi',
  'Gujarat',
  'Rajasthan',
  'Uttar Pradesh',
  'West Bengal',
  'Goa',
  'Odisha',
  'Madhya Pradesh',
  'Punjab',
  'Haryana',
  'Bihar',
  'Assam',
];

export const TAMIL_NADU_DISTRICTS: DistrictInfo[] = [
  {
    name: 'Chennai',
    areas: [
      { name: 'Velachery', pinCode: '600042', latitude: 12.9716, longitude: 80.2435 },
      { name: 'T. Nagar', pinCode: '600017', latitude: 13.0418, longitude: 80.2341 },
      { name: 'Anna Nagar', pinCode: '600040', latitude: 13.085, longitude: 80.2101 },
      { name: 'Adyar', pinCode: '600020', latitude: 13.0012, longitude: 80.2565 },
      { name: 'Guindy', pinCode: '600032', latitude: 13.0067, longitude: 80.2021 },
      { name: 'Mylapore', pinCode: '600004', latitude: 13.0368, longitude: 80.2676 },
      { name: 'Nungambakkam', pinCode: '600034', latitude: 13.0569, longitude: 80.2425 },
      { name: 'Tambaram', pinCode: '600045', latitude: 12.9249, longitude: 80.1 },
      { name: 'Porur', pinCode: '600116', latitude: 13.0382, longitude: 80.1565 },
      { name: 'Chromepet', pinCode: '600044', latitude: 12.9516, longitude: 80.1462 },
      { name: 'Vadapalani', pinCode: '600026', latitude: 13.05, longitude: 80.2121 },
      { name: 'George Town', pinCode: '600001', latitude: 12.9645, longitude: 80.2312 },
      { name: 'Park Town', pinCode: '600003', latitude: 12.982, longitude: 80.251 },
      { name: 'Sholinganallur', pinCode: '600119', latitude: 12.901, longitude: 80.2279 },
      { name: 'Thiruvanmiyur', pinCode: '600041', latitude: 12.983, longitude: 80.2594 },
      { name: 'Egmore', pinCode: '600008', latitude: 13.0732, longitude: 80.2609 },
      { name: 'Saidapet', pinCode: '600015', latitude: 13.0213, longitude: 80.2231 },
      { name: 'Kilpauk', pinCode: '600010', latitude: 13.0784, longitude: 80.2412 },
      { name: 'Perambur', pinCode: '600011', latitude: 13.1075, longitude: 80.2334 },
      { name: 'Alwarpet', pinCode: '600018', latitude: 13.0336, longitude: 80.252 },
      { name: 'Koyambedu', pinCode: '600107', latitude: 13.0718, longitude: 80.1944 },
      { name: 'Pallavaram', pinCode: '600043', latitude: 12.9675, longitude: 80.1491 },
    ],
  },
  {
    name: 'Coimbatore',
    areas: [
      { name: 'Gandhipuram', pinCode: '641012', latitude: 11.0183, longitude: 76.9676 },
      { name: 'RS Puram', pinCode: '641002', latitude: 11.0089, longitude: 76.949 },
      { name: 'Peelamedu', pinCode: '641004', latitude: 11.0286, longitude: 77.0044 },
      { name: 'Saibaba Colony', pinCode: '641011', latitude: 11.0264, longitude: 76.9452 },
      { name: 'Singanallur', pinCode: '641005', latitude: 10.9996, longitude: 77.0266 },
      { name: 'Saravanampatti', pinCode: '641035', latitude: 11.0805, longitude: 76.9943 },
      { name: 'Town Hall', pinCode: '641001', latitude: 10.9972, longitude: 76.9601 },
      { name: 'Ramanathapuram', pinCode: '641045', latitude: 10.9942, longitude: 76.9859 },
      { name: 'Ganapathy', pinCode: '641006', latitude: 11.0416, longitude: 76.979 },
      { name: 'Kuniyamuthur', pinCode: '641008', latitude: 10.9602, longitude: 76.9461 },
      { name: 'Kovaipudur', pinCode: '641042', latitude: 10.9385, longitude: 76.9329 },
      { name: 'Vadavalli', pinCode: '641041', latitude: 11.0195, longitude: 76.9037 },
      { name: 'Thudiyalur', pinCode: '641034', latitude: 11.0792, longitude: 76.9383 },
      { name: 'Sulur', pinCode: '641402', latitude: 11.0242, longitude: 77.1264 },
      { name: 'Hopes College', pinCode: '641004', latitude: 11.025, longitude: 77.012 },
    ],
  },
  {
    name: 'Madurai',
    areas: [
      { name: 'Goripalayam', pinCode: '625002', latitude: 9.9298, longitude: 78.1348 },
      { name: 'KK Nagar', pinCode: '625020', latitude: 9.9312, longitude: 78.1512 },
      { name: 'Anna Nagar', pinCode: '625020', latitude: 9.9192, longitude: 78.1504 },
      { name: 'Simmakkal', pinCode: '625001', latitude: 9.9261, longitude: 78.1224 },
      { name: 'Mattuthavani', pinCode: '625007', latitude: 9.9457, longitude: 78.1611 },
      { name: 'Periyar Bus Stand', pinCode: '625001', latitude: 9.9165, longitude: 78.113 },
      { name: 'Tallakulam', pinCode: '625002', latitude: 9.9366, longitude: 78.1352 },
      { name: 'Teppakulam', pinCode: '625009', latitude: 9.909, longitude: 78.1478 },
      { name: 'Tirunagar', pinCode: '625006', latitude: 9.8789, longitude: 78.0673 },
      { name: 'Villapuram', pinCode: '625012', latitude: 9.8973, longitude: 78.1274 },
    ],
  },
  {
    name: 'Tiruchirappalli',
    areas: [
      { name: 'Thillai Nagar', pinCode: '620018', latitude: 10.8284, longitude: 78.6868 },
      { name: 'Cantonment', pinCode: '620001', latitude: 10.8066, longitude: 78.6856 },
      { name: 'Srirangam', pinCode: '620006', latitude: 10.8624, longitude: 78.6917 },
      { name: 'KK Nagar', pinCode: '620021', latitude: 10.7788, longitude: 78.6943 },
      { name: 'Central Bus Stand', pinCode: '620001', latitude: 10.8021, longitude: 78.6845 },
      { name: 'TVS Tollgate', pinCode: '620020', latitude: 10.796, longitude: 78.705 },
      { name: 'Ponmalai (Golden Rock)', pinCode: '620004', latitude: 10.7876, longitude: 78.7185 },
    ],
  },
  {
    name: 'Salem',
    areas: [
      { name: 'Fairlands', pinCode: '636016', latitude: 11.6775, longitude: 78.136 },
      { name: 'Salem Junction', pinCode: '636005', latitude: 11.6683, longitude: 78.123 },
      { name: 'Hasthampatti', pinCode: '636007', latitude: 11.6802, longitude: 78.1565 },
      { name: 'Meyyanur', pinCode: '636004', latitude: 11.6669, longitude: 78.1354 },
      { name: 'Alagapuram', pinCode: '636016', latitude: 11.6845, longitude: 78.142 },
      { name: 'Suramangalam', pinCode: '636005', latitude: 11.672, longitude: 78.118 },
      { name: 'Ammapet', pinCode: '636003', latitude: 11.656, longitude: 78.1812 },
    ],
  },
  {
    name: 'Tiruppur',
    areas: [
      { name: 'Avinashi Road', pinCode: '641602', latitude: 11.112, longitude: 77.348 },
      { name: 'Kangeyam Road', pinCode: '641604', latitude: 11.0965, longitude: 77.362 },
      { name: 'Palladam Road', pinCode: '641604', latitude: 11.092, longitude: 77.342 },
      { name: 'Dharapuram Road', pinCode: '641608', latitude: 11.085, longitude: 77.355 },
      { name: 'Kumar Nagar', pinCode: '641603', latitude: 11.121, longitude: 77.337 },
    ],
  },
  {
    name: 'Erode',
    areas: [
      { name: 'Perundurai Road', pinCode: '638011', latitude: 11.3325, longitude: 77.712 },
      { name: 'Brough Road', pinCode: '638001', latitude: 11.3432, longitude: 77.728 },
      { name: 'Veerappanchatram', pinCode: '638004', latitude: 11.361, longitude: 77.716 },
      { name: 'Surampatti', pinCode: '638009', latitude: 11.328, longitude: 77.724 },
    ],
  },
  {
    name: 'Tirunelveli',
    areas: [
      { name: 'Palayamkottai', pinCode: '627002', latitude: 8.718, longitude: 77.742 },
      { name: 'Tirunelveli Junction', pinCode: '627001', latitude: 8.729, longitude: 77.715 },
      { name: 'Tirunelveli Town', pinCode: '627006', latitude: 8.732, longitude: 77.689 },
      { name: 'Vannarpettai', pinCode: '627003', latitude: 8.725, longitude: 77.731 },
    ],
  },
  {
    name: 'Vellore',
    areas: [
      { name: 'Katpadi', pinCode: '632014', latitude: 12.9734, longitude: 79.1384 },
      { name: 'Bagayam', pinCode: '632002', latitude: 12.871, longitude: 79.135 },
      { name: 'Gandhi Nagar', pinCode: '632006', latitude: 12.965, longitude: 79.146 },
      { name: 'Sathuvachari', pinCode: '632009', latitude: 12.936, longitude: 79.168 },
    ],
  },
  {
    name: 'Chengalpattu',
    areas: [
      { name: 'Chengalpattu Town', pinCode: '603001', latitude: 12.6819, longitude: 79.9888 },
      { name: 'Maraimalai Nagar', pinCode: '603209', latitude: 12.7937, longitude: 80.0255 },
      { name: 'Singaperumal Koil', pinCode: '603204', latitude: 12.7634, longitude: 80.0032 },
      { name: 'Mahindra World City', pinCode: '603004', latitude: 12.7297, longitude: 80.0076 },
    ],
  },
  {
    name: 'Kanchipuram',
    areas: [
      { name: 'Kanchipuram Town', pinCode: '631501', latitude: 12.8342, longitude: 79.7036 },
      { name: 'Sriperumbudur', pinCode: '602105', latitude: 12.9719, longitude: 79.9405 },
      { name: 'Walajabad', pinCode: '631605', latitude: 12.7963, longitude: 79.8242 },
    ],
  },
  {
    name: 'Thanjavur',
    areas: [
      { name: 'Thanjavur Old Bus Stand', pinCode: '613001', latitude: 10.787, longitude: 79.1378 },
      { name: 'Medical College Area', pinCode: '613004', latitude: 10.758, longitude: 79.112 },
      { name: 'Kumbakonam', pinCode: '612001', latitude: 10.9602, longitude: 79.3845 },
    ],
  },
  {
    name: 'Dindigul',
    areas: [
      { name: 'Dindigul Town', pinCode: '624001', latitude: 10.3673, longitude: 77.9803 },
      { name: 'Palani', pinCode: '624601', latitude: 10.4503, longitude: 77.5197 },
      { name: 'Kodaikanal', pinCode: '624101', latitude: 10.2381, longitude: 77.4892 },
    ],
  },
  {
    name: 'Kanyakumari',
    areas: [
      { name: 'Nagercoil', pinCode: '629001', latitude: 8.1833, longitude: 77.4119 },
      { name: 'Kanyakumari Main', pinCode: '629702', latitude: 8.0883, longitude: 77.5385 },
      { name: 'Marthandam', pinCode: '629165', latitude: 8.3072, longitude: 77.2215 },
    ],
  },
  {
    name: 'Cuddalore',
    areas: [
      { name: 'Cuddalore Town', pinCode: '607001', latitude: 11.748, longitude: 79.7714 },
      { name: 'Chidambaram', pinCode: '608001', latitude: 11.3992, longitude: 79.6936 },
      { name: 'Neyveli', pinCode: '607801', latitude: 11.5996, longitude: 79.4862 },
    ],
  },
  {
    name: 'Dharmapuri',
    areas: [
      { name: 'Dharmapuri Town', pinCode: '636701', latitude: 12.1211, longitude: 78.1582 },
      { name: 'Harur', pinCode: '636903', latitude: 12.062, longitude: 78.496 },
    ],
  },
  {
    name: 'Krishnagiri',
    areas: [
      { name: 'Hosur', pinCode: '635109', latitude: 12.7409, longitude: 77.8253 },
      { name: 'Krishnagiri Town', pinCode: '635001', latitude: 12.5266, longitude: 78.2146 },
    ],
  },
  {
    name: 'Namakkal',
    areas: [
      { name: 'Namakkal Town', pinCode: '637001', latitude: 11.2189, longitude: 78.1674 },
      { name: 'Tiruchengode', pinCode: '637211', latitude: 11.3804, longitude: 77.8967 },
    ],
  },
  {
    name: 'Karur',
    areas: [
      { name: 'Karur Town', pinCode: '639001', latitude: 10.9601, longitude: 78.0766 },
      { name: 'Kulithalai', pinCode: '639107', latitude: 10.9325, longitude: 78.4184 },
    ],
  },
  {
    name: 'Nilgiris',
    areas: [
      { name: 'Ooty (Udhagamandalam)', pinCode: '643001', latitude: 11.4102, longitude: 76.695 },
      { name: 'Coonoor', pinCode: '643101', latitude: 11.353, longitude: 76.7959 },
      { name: 'Kotagiri', pinCode: '643217', latitude: 11.4225, longitude: 76.866 },
    ],
  },
  {
    name: 'Pudukkottai',
    areas: [
      { name: 'Pudukkottai Town', pinCode: '622001', latitude: 10.3797, longitude: 78.8208 },
      { name: 'Aranthangi', pinCode: '614616', latitude: 10.1634, longitude: 78.9961 },
    ],
  },
  {
    name: 'Ramanathapuram',
    areas: [
      { name: 'Ramanathapuram Town', pinCode: '623501', latitude: 9.3639, longitude: 78.8395 },
      { name: 'Rameswaram', pinCode: '623526', latitude: 9.2876, longitude: 79.3129 },
    ],
  },
  {
    name: 'Sivaganga',
    areas: [
      { name: 'Sivaganga Town', pinCode: '630561', latitude: 9.8433, longitude: 78.4809 },
      { name: 'Karaikudi', pinCode: '630001', latitude: 10.0668, longitude: 78.7732 },
    ],
  },
  {
    name: 'Theni',
    areas: [
      { name: 'Theni Town', pinCode: '625531', latitude: 10.0104, longitude: 77.4768 },
      { name: 'Periyakulam', pinCode: '625601', latitude: 10.117, longitude: 77.5484 },
    ],
  },
  {
    name: 'Thoothukudi',
    areas: [
      { name: 'Thoothukudi Town', pinCode: '628001', latitude: 8.7642, longitude: 78.1348 },
      { name: 'Kovilpatti', pinCode: '628501', latitude: 9.1742, longitude: 77.8687 },
    ],
  },
  {
    name: 'Tiruvallur',
    areas: [
      { name: 'Tiruvallur Town', pinCode: '602001', latitude: 13.1437, longitude: 79.9083 },
      { name: 'Avadi', pinCode: '600054', latitude: 13.1147, longitude: 80.0982 },
      { name: 'Ambattur', pinCode: '600053', latitude: 13.1143, longitude: 80.1548 },
      { name: 'Ponneri', pinCode: '601204', latitude: 13.3323, longitude: 80.1942 },
    ],
  },
  {
    name: 'Tiruvannamalai',
    areas: [
      { name: 'Tiruvannamalai Town', pinCode: '606601', latitude: 12.2253, longitude: 79.0747 },
      { name: 'Arani', pinCode: '632301', latitude: 12.6712, longitude: 79.2844 },
    ],
  },
  {
    name: 'Tiruvarur',
    areas: [
      { name: 'Tiruvarur Town', pinCode: '610001', latitude: 10.7725, longitude: 79.6365 },
      { name: 'Mannargudi', pinCode: '614001', latitude: 10.6667, longitude: 79.45 },
    ],
  },
  {
    name: 'Viluppuram',
    areas: [
      { name: 'Viluppuram Town', pinCode: '605602', latitude: 11.9401, longitude: 79.4861 },
      { name: 'Tindivanam', pinCode: '604001', latitude: 12.2272, longitude: 79.6515 },
    ],
  },
  {
    name: 'Virudhunagar',
    areas: [
      { name: 'Virudhunagar Town', pinCode: '626001', latitude: 9.5872, longitude: 77.9579 },
      { name: 'Sivakasi', pinCode: '626123', latitude: 9.4532, longitude: 77.7972 },
      { name: 'Rajapalayam', pinCode: '626117', latitude: 9.4534, longitude: 77.5539 },
    ],
  },
  {
    name: 'Ariyalur',
    areas: [
      { name: 'Ariyalur Town', pinCode: '621704', latitude: 11.1401, longitude: 79.0786 },
      { name: 'Jayankondam', pinCode: '621802', latitude: 11.2167, longitude: 79.35 },
    ],
  },
  {
    name: 'Kallakurichi',
    areas: [
      { name: 'Kallakurichi Town', pinCode: '606202', latitude: 11.738, longitude: 78.962 },
      { name: 'Ulundurpet', pinCode: '606107', latitude: 11.6917, longitude: 79.2905 },
    ],
  },
  {
    name: 'Mayiladuthurai',
    areas: [
      { name: 'Mayiladuthurai Town', pinCode: '609001', latitude: 11.1075, longitude: 79.6524 },
      { name: 'Sirkazhi', pinCode: '609110', latitude: 11.2333, longitude: 79.7333 },
    ],
  },
  {
    name: 'Nagapattinam',
    areas: [
      { name: 'Nagapattinam Town', pinCode: '611001', latitude: 10.7672, longitude: 79.8449 },
      { name: 'Velankanni', pinCode: '611111', latitude: 10.68, longitude: 79.84 },
    ],
  },
  {
    name: 'Perambalur',
    areas: [
      { name: 'Perambalur Town', pinCode: '621212', latitude: 11.2333, longitude: 78.8833 },
    ],
  },
  {
    name: 'Ranipet',
    areas: [
      { name: 'Ranipet Town', pinCode: '632401', latitude: 12.9272, longitude: 79.3331 },
      { name: 'Arakkonam', pinCode: '631001', latitude: 13.0833, longitude: 79.6667 },
      { name: 'Walajapet', pinCode: '632513', latitude: 12.93, longitude: 79.37 },
    ],
  },
  {
    name: 'Tenkasi',
    areas: [
      { name: 'Tenkasi Town', pinCode: '627811', latitude: 8.9594, longitude: 77.316 },
      { name: 'Courtallam', pinCode: '627802', latitude: 8.93, longitude: 77.27 },
      { name: 'Sankarankovil', pinCode: '627756', latitude: 9.17, longitude: 77.53 },
    ],
  },
  {
    name: 'Tirupathur',
    areas: [
      { name: 'Tirupathur Town', pinCode: '635601', latitude: 12.492, longitude: 78.567 },
      { name: 'Vaniyambadi', pinCode: '635751', latitude: 12.6825, longitude: 78.6206 },
      { name: 'Ambur', pinCode: '635802', latitude: 12.7907, longitude: 78.7166 },
    ],
  },
];

// Other States fallback districts and hubs
export const OTHER_STATE_DATA: Record<string, DistrictInfo[]> = {
  Kerala: [
    {
      name: 'Ernakulam (Kochi)',
      areas: [
        { name: 'Edappally', pinCode: '682024', latitude: 10.0261, longitude: 76.3125 },
        { name: 'MG Road', pinCode: '682016', latitude: 9.9674, longitude: 76.2818 },
        { name: 'Kaloor', pinCode: '682017', latitude: 9.9986, longitude: 76.2925 },
      ],
    },
    {
      name: 'Thiruvananthapuram',
      areas: [
        { name: 'East Fort', pinCode: '695023', latitude: 8.4835, longitude: 76.9452 },
        { name: 'Technopark', pinCode: '695581', latitude: 8.5581, longitude: 76.8809 },
      ],
    },
  ],
  Karnataka: [
    {
      name: 'Bengaluru Urban',
      areas: [
        { name: 'Koramangala', pinCode: '560034', latitude: 12.9352, longitude: 77.6245 },
        { name: 'Indiranagar', pinCode: '560038', latitude: 12.9784, longitude: 77.6408 },
        { name: 'Whitefield', pinCode: '560066', latitude: 12.9698, longitude: 77.75 },
        { name: 'Electronic City', pinCode: '560100', latitude: 12.8399, longitude: 77.677 },
        { name: 'Jayanagar', pinCode: '560011', latitude: 12.9308, longitude: 77.5838 },
      ],
    },
  ],
  Puducherry: [
    {
      name: 'Puducherry',
      areas: [
        { name: 'White Town', pinCode: '605001', latitude: 11.9338, longitude: 79.8335 },
        { name: 'Lawspet', pinCode: '605008', latitude: 11.9616, longitude: 79.8152 },
      ],
    },
  ],
};

export function getDistrictsForState(state: string): DistrictInfo[] {
  if (state === 'Tamil Nadu' || !state) {
    return TAMIL_NADU_DISTRICTS;
  }
  return OTHER_STATE_DATA[state] || [
    {
      name: `${state} Central`,
      areas: [{ name: `${state} Main Market`, pinCode: '600001', latitude: 13.0827, longitude: 80.2707 }],
    },
  ];
}
