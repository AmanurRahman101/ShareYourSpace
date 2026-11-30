/* ============================================================
   ShareYourSpace — data layer
   Bangladesh commercial market · dummy listings with real photos
   ============================================================ */

const DIVISIONS = [
  { id: "dhaka", name: "Dhaka", bn: "ঢাকা" },
  { id: "chattogram", name: "Chattogram", bn: "চট্টগ্রাম" },
  { id: "sylhet", name: "Sylhet", bn: "সিলেট" },
  { id: "khulna", name: "Khulna", bn: "খুলনা" },
  { id: "rajshahi", name: "Rajshahi", bn: "রাজশাহী" },
  { id: "barishal", name: "Barishal", bn: "বরিশাল" },
  { id: "rangpur", name: "Rangpur", bn: "রংপুর" },
  { id: "mymensingh", name: "Mymensingh", bn: "ময়মনসিংহ" },
];

const TYPES = [
  { id: "office", name: "Office", icon: "office" },
  { id: "retail", name: "Retail / Shop", icon: "shop" },
  { id: "warehouse", name: "Warehouse", icon: "warehouse" },
  { id: "restaurant", name: "Restaurant / Café", icon: "cafe" },
  { id: "land", name: "Land / Plot", icon: "land" },
  { id: "coworking", name: "Coworking Desk", icon: "desk" },
];

const AMENITIES = [
  "Lift", "Parking", "Generator", "Internet (Fibre)", "AC",
  "Security", "CCTV", "Balcony", "Washroom", "Kitchen",
  "Loading Bay", "Fire Exit", "Solar", "Roof Access",
];

/* fallback gradient shown while photos load (or if they fail) */
const GRADIENTS = [
  ["#0E6B4C", "#0A3B2C"],
  ["#B85C2E", "#6E321A"],
  ["#2C4A7C", "#16263F"],
  ["#8A6D3B", "#4E3A1C"],
  ["#3E6B6B", "#1C3434"],
  ["#7A4A6B", "#3E2436"],
  ["#4A6B3E", "#25361C"],
  ["#6B4A4A", "#361F1F"],
];

const U = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

const LISTINGS = [
  {
    id: "L1", mode: "rent", type: "office", title: "Grade-A office floor in Gulshan 2",
    division: "dhaka", area: "Gulshan 2, Dhaka", address: "Road 62, Gulshan 2, Dhaka 1212",
    price: 180000, unit: "month", size: 3200, sizeUnit: "sqft",
    verified: true, featured: true, posted: "2 days ago", yearBuilt: 2019, floors: 14, condition: "Excellent",
    gradient: 0, lat: 23.7925, lng: 90.4078,
    photos: [
      U("photo-1497366216548-37526070297c"),
      U("photo-1497366754035-f200968a6e72"),
      U("photo-1524758631624-e2822e304c36"),
    ],
    desc: "A bright, fully-fitted Grade-A office floor with panoramic city views, 24/7 access, and a dedicated lift lobby. Ideal for a tech firm, regional HQ, or bank branch. Immediate handover — plug in and start work.",
    amenities: ["Lift", "Parking", "Generator", "Internet (Fibre)", "AC", "Security", "CCTV", "Washroom", "Kitchen"],
    agent: { name: "Farhan Kabir", role: "Verified Agent", phone: "+880 1711-204050", rating: 4.9 },
  },
  {
    id: "L2", mode: "sale", type: "retail", title: "Corner showroom on Dhanmondi main road",
    division: "dhaka", area: "Dhanmondi, Dhaka", address: "Satmasjid Road, Dhanmondi, Dhaka",
    price: 4200000, unit: "total", size: 1800, sizeUnit: "sqft",
    verified: true, featured: true, posted: "5 hours ago", yearBuilt: 2012, floors: 2, condition: "Good",
    gradient: 1, lat: 23.7465, lng: 90.3765,
    photos: [
      U("photo-1441986300917-64674bd600d8"),
      U("photo-1441984904996-e0b6ba687e04"),
      U("photo-1524758631624-e2822e304c36"),
    ],
    desc: "High-footfall corner showroom with double frontage on Dhanmondi's busiest retail stretch. Two floors plus a mezzanine and storage loft. Clear title, ready to transfer — bring your signage and open.",
    amenities: ["Parking", "AC", "Security", "CCTV", "Washroom", "Roof Access"],
    agent: { name: "Nusrat Jahan", role: "Verified Agent", phone: "+880 1811-339221", rating: 4.8 },
  },
  {
    id: "L3", mode: "lease", type: "warehouse", title: "Industrial warehouse near Chattogram port",
    division: "chattogram", area: "Patenga, Chattogram", address: "Patenga EPZ Road, Chattogram",
    price: 250000, unit: "month", size: 12000, sizeUnit: "sqft",
    verified: true, featured: false, posted: "1 day ago", yearBuilt: 2016, floors: 1, condition: "Excellent",
    gradient: 2, lat: 22.3569, lng: 91.7676,
    photos: [
      U("photo-1586528116311-ad8dd3c8310d"),
      U("photo-1553413077-190dd305871c"),
      U("photo-1601584115197-04ecc0da31d7"),
    ],
    desc: "12,000 sqft clear-height warehouse with 40ft container access, loading bays, and 3-phase power. Minutes from the port and EPZ. Long lease preferred — serious logistics tenants only.",
    amenities: ["Loading Bay", "Generator", "Security", "CCTV", "Washroom", "Fire Exit", "Parking"],
    agent: { name: "Imran Hossain", role: "Verified Agent", phone: "+880 1911-778899", rating: 4.7 },
  },
  {
    id: "L4", mode: "rent", type: "restaurant", title: "Rooftop café space in Old Dhaka",
    division: "dhaka", area: "Lalbagh, Dhaka", address: "Lalbagh Fort area, Dhaka",
    price: 95000, unit: "month", size: 1400, sizeUnit: "sqft",
    verified: false, featured: true, posted: "3 days ago", yearBuilt: 1998, floors: 1, condition: "Good",
    gradient: 3, lat: 23.7180, lng: 90.4130,
    photos: [
      U("photo-1554118811-1e0d58224f24"),
      U("photo-1552566626-52f8b828add9"),
      U("photo-1514933651103-005eec06c04b"),
    ],
    desc: "Charming rooftop with skyline and fort views, fitted kitchen, and 60-cover seating. Walk-in trade from the surrounding food scene. Grease trap and gas line already in place.",
    amenities: ["Kitchen", "Washroom", "Generator", "Roof Access", "Balcony", "Security"],
    agent: { name: "Tariq Aziz", role: "Owner", phone: "+880 1611-445566", rating: 4.6 },
  },
  {
    id: "L5", mode: "sale", type: "land", title: "Commercial plot on Sylhet–Jakiganj highway",
    division: "sylhet", area: "Zindabazar, Sylhet", address: "Sylhet–Jakiganj Highway, Sylhet",
    price: 9500000, unit: "total", size: 15000, sizeUnit: "sqft",
    verified: true, featured: false, posted: "1 week ago", yearBuilt: null, floors: 0, condition: "Clear title",
    gradient: 4, lat: 24.8949, lng: 91.8687,
    photos: [
      U("photo-1500382017468-9049fed747ef"),
      U("photo-1472214103451-9374bd1c798e"),
      U("photo-1449824913935-59a10b8d2000"),
    ],
    desc: "Road-facing commercial plot with highway frontage, ideal for a fuel station, plaza, or logistics hub. Clear deed, mouza-confirmed, conversion ready. Site visit recommended before offer.",
    amenities: ["Security"],
    agent: { name: "Rumana Akter", role: "Verified Agent", phone: "+880 1711-998877", rating: 4.8 },
  },
  {
    id: "L6", mode: "rent", type: "coworking", title: "Hot desks in a Banani coworking hub",
    division: "dhaka", area: "Banani, Dhaka", address: "Kemal Ataturk Ave, Banani, Dhaka",
    price: 12000, unit: "seat", size: 1, sizeUnit: "desk",
    verified: true, featured: true, posted: "6 hours ago", yearBuilt: 2021, floors: 6, condition: "Excellent",
    gradient: 5, lat: 23.7930, lng: 90.4050,
    photos: [
      U("photo-1497366811353-6870744d04b2"),
      U("photo-1522071820081-009f0129c71c"),
      U("photo-1519389950473-47ba0277781c"),
    ],
    desc: "Flexible hot desk in a sunlit, plant-filled workspace. Fibre internet, unlimited coffee, meeting-room credits, and a community of 200+ founders. Priced per seat, monthly.",
    amenities: ["Internet (Fibre)", "AC", "Kitchen", "Security", "CCTV", "Washroom"],
    agent: { name: "Mahedi Hasan", role: "Community Lead", phone: "+880 1911-223344", rating: 4.9 },
  },
  {
    id: "L7", mode: "lease", type: "office", title: "Serviced office suite in Beximco, Kawran Bazar",
    division: "dhaka", area: "Kawran Bazar, Dhaka", address: "Beximco Bhaban, Dhanmondi–Motijheel Rd",
    price: 140000, unit: "month", size: 2400, sizeUnit: "sqft",
    verified: true, featured: false, posted: "4 days ago", yearBuilt: 2004, floors: 12, condition: "Excellent",
    gradient: 6, lat: 23.7320, lng: 90.4000,
    photos: [
      U("photo-1497366216548-37526070297c"),
      U("photo-1497366754035-f200968a6e72"),
      U("photo-1556761175-b413da4baf72"),
    ],
    desc: "Plug-and-play serviced suite with 40 workstations, two cabins, and a conference room. Reception, pantry, and daily housekeeping included in the lease. Ready for immediate occupation.",
    amenities: ["Lift", "Generator", "Internet (Fibre)", "AC", "Security", "CCTV", "Washroom", "Kitchen"],
    agent: { name: "Sadia Rahman", role: "Verified Agent", phone: "+880 1811-556677", rating: 4.7 },
  },
  {
    id: "L8", mode: "sale", type: "retail", title: "Beachfront retail unit, Cox's Bazar",
    division: "chattogram", area: "Kolatoli, Cox's Bazar", address: "Marine Drive, Kolatoli, Cox's Bazar",
    price: 6800000, unit: "total", size: 900, sizeUnit: "sqft",
    verified: false, featured: true, posted: "2 weeks ago", yearBuilt: 2010, floors: 1, condition: "Good",
    gradient: 7, lat: 21.6450, lng: 92.0050,
    photos: [
      U("photo-1519046904884-53103b34b206"),
      U("photo-1507525428034-b723cf961d3e"),
      U("photo-1559827260-dc66d52bef19"),
    ],
    desc: "Ground-floor retail unit a short walk from the beach, surrounded by hotels and cafés. Strong seasonal and year-round tourist footfall. Vacant possession — handover on signing.",
    amenities: ["AC", "Security", "Washroom", "Balcony"],
    agent: { name: "Jahangir Alam", role: "Owner", phone: "+880 1611-909090", rating: 4.5 },
  },
  {
    id: "L9", mode: "rent", type: "office", title: "Startup office in Khulna's Sonadanga",
    division: "khulna", area: "Sonadanga, Khulna", address: "Sonadanga R/A, Khulna",
    price: 45000, unit: "month", size: 1100, sizeUnit: "sqft",
    verified: true, featured: false, posted: "3 days ago", yearBuilt: 2017, floors: 4, condition: "Good",
    gradient: 0, lat: 22.8100, lng: 89.5700,
    photos: [
      U("photo-1524758631624-e2822e304c36"),
      U("photo-1497366754035-f200968a6e72"),
      U("photo-1497215728101-856f4ea42174"),
    ],
    desc: "Affordable, airy office space above a café, with two cabins and an open floor for 15. Fibre-ready, lift access, and secure parking for two cars. Ideal for growing regional teams.",
    amenities: ["Lift", "Internet (Fibre)", "AC", "Security", "Washroom", "Parking"],
    agent: { name: "Mehedi Islam", role: "Verified Agent", phone: "+880 1711-121212", rating: 4.6 },
  },
  {
    id: "L10", mode: "lease", type: "warehouse", title: "Cold-storage warehouse, Rajshahi",
    division: "rajshahi", area: "Bypass, Rajshahi", address: "Rajshahi Bypass Rd, Rajshahi",
    price: 320000, unit: "month", size: 18000, sizeUnit: "sqft",
    verified: true, featured: false, posted: "5 days ago", yearBuilt: 2020, floors: 1, condition: "Excellent",
    gradient: 2, lat: 24.3745, lng: 88.6042,
    photos: [
      U("photo-1586528116311-ad8dd3c8310d"),
      U("photo-1601584115197-04ecc0da31d7"),
      U("photo-1553413077-190dd305871c"),
    ],
    desc: "Temperature-controlled cold storage with backup generators and 24/7 security. Suitable for agri-logistics and pharma distribution. Dock levellers on two bays, direct highway access.",
    amenities: ["Loading Bay", "Generator", "Security", "CCTV", "Fire Exit", "Parking", "Washroom"],
    agent: { name: "Afzal Chowdhury", role: "Verified Agent", phone: "+880 1911-343434", rating: 4.8 },
  },
  {
    id: "L11", mode: "rent", type: "restaurant", title: "High-street food court stall, Barishal",
    division: "barishal", area: "Nodda, Barishal", address: "College Rd, Barishal",
    price: 38000, unit: "month", size: 420, sizeUnit: "sqft",
    verified: false, featured: false, posted: "1 week ago", yearBuilt: 2015, floors: 1, condition: "Fair",
    gradient: 3, lat: 22.7010, lng: 90.3535,
    photos: [
      U("photo-1514933651103-005eec06c04b"),
      U("photo-1552566626-52f8b828add9"),
      U("photo-1466978913421-dad2ebd01d17"),
    ],
    desc: "Compact, fitted food-court stall in a busy mall with extractor, gas, and washpoint. Low fit-out cost, high footfall from students and families. Turnkey for a fast-food or tea concept.",
    amenities: ["Kitchen", "Washroom", "AC", "Security", "Fire Exit"],
    agent: { name: "Shahriar Kabir", role: "Owner", phone: "+880 1611-787878", rating: 4.4 },
  },
  {
    id: "L12", mode: "sale", type: "office", title: "Full-floor HQ in Mymensingh",
    division: "mymensingh", area: "Ganginara, Mymensingh", address: "Ganginara, Mymensingh",
    price: 3100000, unit: "total", size: 2600, sizeUnit: "sqft",
    verified: true, featured: false, posted: "6 days ago", yearBuilt: 2011, floors: 5, condition: "Good",
    gradient: 4, lat: 24.7471, lng: 90.4203,
    photos: [
      U("photo-1486406146926-c627a92ad1ab"),
      U("photo-1497366216548-37526070297c"),
      U("photo-1524758631624-e2822e304c36"),
    ],
    desc: "Entire third floor with lift access, 30 workstations, two cabins, and a terrace. Clear title, vacant, and ready for a corporate fit-out. Strong connectivity across northern Bangladesh.",
    amenities: ["Lift", "Generator", "Internet (Fibre)", "AC", "Security", "CCTV", "Washroom", "Roof Access"],
    agent: { name: "Farhana Yesmin", role: "Verified Agent", phone: "+880 1811-656565", rating: 4.7 },
  },
  {
    id: "L13", mode: "rent", type: "retail", title: "Mall kiosk in Rangpur City Centre",
    division: "rangpur", area: "Chunati, Rangpur", address: "City Centre Mall, Rangpur",
    price: 55000, unit: "month", size: 260, sizeUnit: "sqft",
    verified: true, featured: false, posted: "2 days ago", yearBuilt: 2018, floors: 1, condition: "Excellent",
    gradient: 5, lat: 25.5780, lng: 88.9560,
    photos: [
      U("photo-1483985988355-763728e1935b"),
      U("photo-1519567241046-7f570eee3ce6"),
      U("photo-1441984904996-e0b6ba687e04"),
    ],
    desc: "Prime mall kiosk on the ground-floor atrium with strong weekend traffic. Mall handles security and cleaning; ideal for electronics, cosmetics, or SIM retail. Electricity and display fittings included.",
    amenities: ["AC", "Security", "CCTV", "Washroom"],
    agent: { name: "Rezaul Karim", role: "Verified Agent", phone: "+880 1711-454545", rating: 4.6 },
  },
  {
    id: "L14", mode: "lease", type: "coworking", title: "Private cabin for 6 in Gulshan coworking floor",
    division: "dhaka", area: "Gulshan 1, Dhaka", address: "Gulshan 1, Dhaka",
    price: 85000, unit: "month", size: 350, sizeUnit: "sqft",
    verified: true, featured: false, posted: "8 hours ago", yearBuilt: 2022, floors: 8, condition: "Excellent",
    gradient: 6, lat: 23.8050, lng: 90.4150,
    photos: [
      U("photo-1519389950473-47ba0277781c"),
      U("photo-1497366811353-6870744d04b2"),
      U("photo-1522071820081-009f0129c71c"),
    ],
    desc: "Lockable private cabin for a team of six inside a premium coworking floor. Includes meeting-room hours, mail handling, and 24/7 biometric access. Flexible 3, 6, or 12-month terms.",
    amenities: ["Lift", "Internet (Fibre)", "AC", "Security", "CCTV", "Washroom", "Kitchen", "Generator"],
    agent: { name: "Nadia Sultana", role: "Community Lead", phone: "+880 1911-808080", rating: 4.9 },
  },
];

/* small helpers so app code can resolve labels without a module system */
const TYPE_LABEL = Object.fromEntries(TYPES.map(t => [t.id, t.name]));
const DIV_LABEL = Object.fromEntries(DIVISIONS.map(d => [d.id, d.name]));
