export type UserRole = "customer" | "dealer" | "admin";
export type DealerStatus = "none" | "pending" | "approved" | "rejected";
export type ProductCategory = "purifiers" | "dispensers" | "pumps" | "filters" | "spares";
export interface Product { id:string; name:string; brand:string; category:ProductCategory; description:string; price:number; dealerPrice:number; sku:string; stock:number; imageUrl?:string; imageNote?:string; active:boolean; featured?:boolean; }
export interface CartLine { productId:string; name:string; unitPrice:number; quantity:number; imageUrl?:string; }
export interface Address { name:string; phone:string; line1:string; line2?:string; city:string; state:string; pincode:string; }
export interface Order { id:string; userId:string; customerName:string; customerPhone:string; role:UserRole; items:CartLine[]; subtotal:number; shipping:number; total:number; address:Address; status:"pending_payment"|"confirmed"|"processing"|"shipped"|"delivered"|"cancelled"; paymentStatus:"unpaid"|"paid"|"failed"|"refunded"; paymentMethod:"cod"|"razorpay_test"; createdAt?:unknown; }
export interface DealerApplication { id:string; userId:string; businessName:string; gstin?:string; phone:string; address:string; status:"pending"|"approved"|"rejected"; createdAt?:unknown; }
export interface ServiceRequest { id:string; userId:string; name:string; phone:string; address:string; product:string; serviceType:"installation"|"maintenance"|"repair"; preferredDate:string; notes?:string; status:"open"|"assigned"|"completed"|"cancelled"; createdAt?:unknown; }
export const money=(value:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(value);export * from "./policy";
export * from "./text";
export * from "./tiers";
