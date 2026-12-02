import type { Product, ProductCategory } from "./index";
type Seed = [string,ProductCategory,string,number,number,string];
const rows:Seed[]=[
["AquaPure RO+UV 8L","purifiers","8-stage RO + UV purifier for borewell and mixed water",12999,10999,"AP-RO-08"],
["AquaPure RO+UV+UF 10L","purifiers","Multi-stage purification with mineral balancing",15999,13499,"AP-RO-10"],
["AquaPure Copper Max 8L","purifiers","Copper infusion with RO and UV purification",17499,14999,"AP-CU-08"],
["AquaPure Alkaline 9L","purifiers","Alkaline mineral cartridge with RO filtration",18999,15999,"AP-AL-09"],
["AquaPure UV Guard 7L","purifiers","UV purification for municipal water supply",6999,5899,"AP-UV-07"],
["AquaPure UF Shield 8L","purifiers","Electricity-free UF purifier for low-TDS water",3499,2899,"AP-UF-08"],
["AquaPure RO Compact 7L","purifiers","Space-saving RO purifier for apartments",9999,8499,"AP-RC-07"],
["AquaPure Smart Sense 10L","purifiers","Digital indicators and multi-stage purification",21999,18499,"AP-SS-10"],
["AquaPure Grand 12L","purifiers","High-capacity family RO water purifier",19999,16999,"AP-GR-12"],
["AquaPure Wall Pro 8L","purifiers","Wall-mounted purifier with detachable tank",11499,9699,"AP-WP-08"],
["AquaFlow Hot & Cold Dispenser","dispensers","Floor-standing hot, normal and cold water dispenser",8999,7599,"AF-HC-01"],
["AquaFlow Tabletop Dispenser","dispensers","Compact countertop water dispenser",2999,2499,"AF-TD-01"],
["AquaFlow Bottom Load Dispenser","dispensers","Bottom-load bottle dispenser with child lock",11999,9999,"AF-BL-01"],
["AquaFlow Stainless Tap Dispenser","dispensers","Manual stainless-steel water dispenser",1299,999,"AF-SS-01"],
["AquaFlow Office Cooler 20L","dispensers","Commercial water cooler for office use",16999,14499,"AF-OC-20"],
["AquaFlow Bottle Stand","dispensers","Durable floor bottle stand",799,599,"AF-BS-01"],
["AquaFlow Booster Pump 100 GPD","pumps","Booster pump for domestic RO systems",1199,899,"AF-BP-100"],
["AquaFlow Booster Pump (75 GPD)","pumps","75 GPD RO booster pump assembly",999,749,"AF-BP-075"],
["AquaFlow 24V Adapter","pumps","24V DC power adapter for RO systems",499,349,"AF-AD-24"],
["AquaFlow Solenoid Valve","pumps","Automatic inlet solenoid valve",349,249,"AF-SV-01"],
["AquaFlow Float Valve","pumps","Automatic tank shut-off float valve",299,199,"AF-FV-01"],
["AquaFlow Pressure Switch","pumps","Low and high pressure switch set",399,279,"AF-PS-01"],
["AquaFlow 100 GPD Membrane","filters","Thin-film composite RO membrane",899,699,"AF-MB-100"],
["AquaFlow 75 GPD Membrane","filters","75 GPD RO replacement membrane",799,599,"AF-MB-075"],
["AquaFlow Sediment Filter 10 inch","filters","5 micron sediment pre-filter cartridge",199,129,"AF-SD-10"],
["AquaFlow Carbon Filter 10 inch","filters","Activated carbon block cartridge",299,199,"AF-CB-10"],
["AquaFlow GAC Filter","filters","Granular activated carbon filter",249,169,"AF-GAC-01"],
["AquaFlow CTO Filter","filters","Chlorine, taste and odour reduction cartridge",299,199,"AF-CTO-01"],
["AquaFlow UF Membrane","filters","Ultrafiltration hollow-fibre membrane",499,349,"AF-UF-01"],
["AquaFlow Mineral Cartridge","filters","Adds essential minerals and improves taste",399,279,"AF-MN-01"],
["AquaFlow Alkaline Cartridge","filters","Alkaline post-treatment cartridge",599,449,"AF-AL-01"],
["AquaFlow Copper Cartridge","filters","Copper-infused post-treatment cartridge",699,499,"AF-CU-01"],
["AquaFlow TDS Controller","filters","Inline TDS adjustment valve",249,169,"AF-TDS-01"],
["AquaFlow Inline Taste Filter","filters","Inline polishing filter for final-stage water",299,199,"AF-IT-01"],
["AquaFlow Filter Set 3-in-1","filters","Sediment, carbon and polishing filter combo",649,449,"AF-3IN1"],
["AquaFlow RO Membrane Housing","spares","Standard membrane housing with cap",299,199,"AF-MH-01"],
["AquaFlow 10 inch Filter Housing","spares","Transparent pre-filter housing",349,249,"AF-FH-10"],
["AquaFlow Faucet Gooseneck","spares","Chrome finish purifier dispensing faucet",399,279,"AF-FA-01"],
["AquaFlow Water Level Sensor","spares","Automatic tank level sensor",199,129,"AF-LS-01"],
["AquaFlow 1/4 inch Tubing 5m","spares","Food-grade RO tubing roll",249,169,"AF-TB-05"],
["AquaFlow 1/4 inch Elbow Set","spares","Quick-connect elbow fittings pack",149,99,"AF-EL-01"],
["AquaFlow T Connector Set","spares","Quick-connect T fittings pack",129,89,"AF-TC-01"],
["AquaFlow Flow Restrictor 300","spares","300 ml/min RO flow restrictor",99,69,"AF-FR-300"],
["AquaFlow Check Valve","spares","Inline non-return check valve",129,89,"AF-CV-01"],
["AquaFlow SMPS 24V","spares","Switch-mode power supply for purifier",599,449,"AF-SMPS-24"],
["AquaFlow Tap Adapter","spares","Universal faucet diverter adapter",199,129,"AF-TA-01"],
["AquaFlow Drain Clamp","spares","RO drain saddle clamp fitting",99,69,"AF-DC-01"],
["AquaFlow UV Lamp 11W","spares","Replacement 11W UV lamp",499,349,"AF-UV-11"],
["AquaFlow UV Chamber","spares","Stainless UV chamber assembly",899,699,"AF-UC-01"],
["AquaFlow Installation Kit","spares","Tubing, fittings and mounting hardware kit",399,279,"AF-IK-01"]
];
const purifierImages=[
"https://www.pureitwater.com/media/catalog/product/c/l/classic_nxt_ro_uv_front_rgb.jpg",
"https://www.vguard.in/waterpurifier/assets/images/rejive-uv-alk/1.jpg",
"https://www.aosmithindia.com/wp-content/uploads/2020/10/X2-New-Shot_01-_-Merged-scaled-1-1-1200x1333.png",
"https://m.media-amazon.com/images/I/51pEvN7LMJL._AC_UF894%2C1000_QL80_.jpg"
];
const dispenserImages=[
"https://s13emagst.akamaized.net/products/69523/69522299/images/res_80e7baca4e907b6413fabd40c133d7d7.png",
"https://img.kilimall.com/c/obs/seller/11341/goods_image/251012084917_e18a7ea49d72144dd6c4747535dddb42.jpg",
"https://www.wonbong.com/jp/data/product/thumb-img1_20231101153050313_01_483x483.jpg"
];
const pumpImages=[
"https://ueeshop.ly200-cdn.com/u_file/UPAX/UPAX839/2303/products/08/f3a70feb90.jpg",
"https://www.lefoogroup.com/uploads/image/20230724/14/02.webp",
"https://storage.sudospaces.com/sudo-mutosi/uploads/media/bom-mutosi-22-1168x1168-2.png"
];
const filterImages=[
"https://www.aquaproduct.in/cdn/shop/files/ere.jpg?v=1765803607&width=1445",
"https://i.ebayimg.com/images/g/krIAAOSwLttl1OuL/s-l1600.jpg",
"https://finest-filters.co.uk/cdn/shop/files/4_stage_reverse_osmosis_filter_set1.jpg?v=1776199199&width=800"
];
export const catalog:Product[]=rows.map(([name,category,description,price,dealerPrice,sku],i)=>({
 id:sku,name,brand:"AquaFlow",category,description,price,dealerPrice,sku,stock:12+(i*7)%43,active:true,featured:i<6,
 imageUrl:category==="purifiers"?purifierImages[i%purifierImages.length]:category==="filters"?filterImages[i%filterImages.length]:category==="dispensers"?dispenserImages[i%dispenserImages.length]:category==="pumps"?pumpImages[i%pumpImages.length]:filterImages[i%filterImages.length],
 imageNote:"Representative category image; verify exact model and compatibility before purchase"
}));