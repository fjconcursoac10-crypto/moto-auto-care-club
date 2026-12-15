import { describe, expect, it } from "vitest";
import { vehicleImageCandidates, EMPTY_GARAGE_ART } from "../garage/VehiclePhoto";

describe("vehicle gallery image selection",()=>{
 const gol={type:"carro" as const,brand:"Volkswagen",model:"Gol G6",year:2014};
 const cb={type:"moto" as const,brand:"Honda",model:"CB 650R",year:2024};
 it("uses model-specific studio art for both vehicles",()=>{
   expect(vehicleImageCandidates(gol)[0]?.src).toBe("/brand/gol-g6-studio.webp?v=gallery2");
   expect(vehicleImageCandidates(cb)[0]?.src).toBe("/brand/cb650r-studio.webp?v=gallery2");
 });
 it("keeps the actual photo first, with local artwork as fallback",()=>{
   const pics=vehicleImageCandidates({...gol,photo_url:"https://example.com/car.jpg"});
   expect(pics[0]?.own).toBe(true);
   expect(pics[1]?.src).toContain("gol-g6-studio.webp");
   expect(pics.at(-1)?.src).toBe(EMPTY_GARAGE_ART);
 });
 it("labels other models as representative",()=>{
   expect(vehicleImageCandidates({...gol,model:"Polo",year:2020})[0]?.label).toContain("Imagem ilustrativa");
 });
});