// Occupancy figures to set a zone's people from (the zone pop-up's Occupancy list), read from the
// documents themselves (METHODS.md; the documents are not kept in the repository):
//  - ASHRAE 62.1-2013 (with Addendum p, 2015), Table 6.2.2.1, Minimum Ventilation Rates in Breathing
//    Zone: the default occupant density, people per 100 m2, "used when actual occupant density is not
//    known" (its Note 4): a typical figure; and the outdoor air rates, Rp (L/s per person) and Ra (L/s
//    per m2 of floor). Categories with no density listed (corridors, warehouses, pools, dwelling units)
//    give air rates only; a dash for Rp is taken as 0.
//  - Vancouver Building By-law 2025, Book I, Table 3.1.17.1, Occupant Load: the floor area per person,
//    m2; the occupant load is the floor area over it, at least that unless the room is shown to hold
//    fewer (Article 3.1.17.1): a maximum, for exits. Uses counted otherwise (fixed seats, suites,
//    dwelling units) are left out.
//
// ASHRAE: [group, category, people per 100 m2 or null, Rp, Ra]; VBBL: [group, use, m2 per person].

export const ASHRAE_62_1 = [
  ["Correctional facilities", "Cell", 25, 2.5, 0.6], ["Correctional facilities", "Dayroom", 30, 2.5, 0.3], ["Correctional facilities", "Guard stations", 15, 2.5, 0.3], ["Correctional facilities", "Booking/waiting", 50, 3.8, 0.3],
  ["Educational facilities", "Daycare (through age 4)", 25, 5, 0.9], ["Educational facilities", "Daycare sickroom", 25, 5, 0.9], ["Educational facilities", "Classrooms (ages 5–8)", 25, 5, 0.6], ["Educational facilities", "Classrooms (age 9 plus)", 35, 5, 0.6], ["Educational facilities", "Lecture classroom", 65, 3.8, 0.3], ["Educational facilities", "Lecture hall (fixed seats)", 150, 3.8, 0.3], ["Educational facilities", "Art classroom", 20, 5, 0.9], ["Educational facilities", "Science laboratories", 25, 5, 0.9], ["Educational facilities", "University/college laboratories", 25, 5, 0.9], ["Educational facilities", "Wood/metal shop", 20, 5, 0.9], ["Educational facilities", "Computer lab", 25, 5, 0.6], ["Educational facilities", "Media center", 25, 5, 0.6], ["Educational facilities", "Music/theater/dance", 35, 5, 0.3], ["Educational facilities", "Multiuse assembly", 100, 3.8, 0.3],
  ["Food and beverage service", "Restaurant dining rooms", 70, 3.8, 0.9], ["Food and beverage service", "Cafeteria/fast-food dining", 100, 3.8, 0.9], ["Food and beverage service", "Bars, cocktail lounges", 100, 3.8, 0.9], ["Food and beverage service", "Kitchen (cooking)", 20, 3.8, 0.6],
  ["General", "Break rooms", 25, 2.5, 0.3], ["General", "Coffee stations", 20, 2.5, 0.3], ["General", "Conference/meeting", 50, 2.5, 0.3], ["General", "Corridors", null, 0, 0.3], ["General", "Occupiable storage rooms for liquids or gels", 2, 2.5, 0.6],
  ["Hotels, motels, resorts, dormitories", "Bedroom/living room", 10, 2.5, 0.3], ["Hotels, motels, resorts, dormitories", "Barracks sleeping areas", 20, 2.5, 0.3], ["Hotels, motels, resorts, dormitories", "Laundry rooms, central", 10, 2.5, 0.6], ["Hotels, motels, resorts, dormitories", "Laundry rooms within dwelling units", 10, 2.5, 0.6], ["Hotels, motels, resorts, dormitories", "Lobbies/prefunction", 30, 3.8, 0.3], ["Hotels, motels, resorts, dormitories", "Multipurpose assembly", 120, 2.5, 0.3],
  ["Office buildings", "Breakrooms", 50, 2.5, 0.6], ["Office buildings", "Main entry lobbies", 10, 2.5, 0.3], ["Office buildings", "Occupiable storage rooms for dry materials", 2, 2.5, 0.3], ["Office buildings", "Office space", 5, 2.5, 0.3], ["Office buildings", "Reception areas", 30, 2.5, 0.3], ["Office buildings", "Telephone/data entry", 60, 2.5, 0.3],
  ["Miscellaneous spaces", "Bank vaults/safe deposit", 5, 2.5, 0.3], ["Miscellaneous spaces", "Banks or bank lobbies", 15, 3.8, 0.3], ["Miscellaneous spaces", "Computer (not printing)", 4, 2.5, 0.3], ["Miscellaneous spaces", "Freezer and refrigerated spaces (<10 °C)", null, 5, 0], ["Miscellaneous spaces", "General manufacturing", 7, 5, 0.9], ["Miscellaneous spaces", "Pharmacy (prep. area)", 10, 2.5, 0.9], ["Miscellaneous spaces", "Photo studios", 10, 2.5, 0.6], ["Miscellaneous spaces", "Shipping/receiving", 2, 5, 0.6], ["Miscellaneous spaces", "Sorting, packing, light assembly", 7, 3.8, 0.6], ["Miscellaneous spaces", "Telephone closets", null, 0, 0], ["Miscellaneous spaces", "Transportation waiting", 100, 3.8, 0.3], ["Miscellaneous spaces", "Warehouses", null, 5, 0.3],
  ["Public assembly spaces", "Auditorium seating area", 150, 2.5, 0.3], ["Public assembly spaces", "Places of religious worship", 120, 2.5, 0.3], ["Public assembly spaces", "Courtrooms", 70, 2.5, 0.3], ["Public assembly spaces", "Legislative chambers", 50, 2.5, 0.3], ["Public assembly spaces", "Libraries", 10, 2.5, 0.6], ["Public assembly spaces", "Lobbies", 150, 2.5, 0.3], ["Public assembly spaces", "Museums (children's)", 40, 3.8, 0.6], ["Public assembly spaces", "Museums/galleries", 40, 3.8, 0.3],
  ["Residential", "Dwelling unit", null, 2.5, 0.3], ["Residential", "Common corridors", null, 0, 0.3],
  ["Retail", "Sales", 15, 3.8, 0.6], ["Retail", "Mall common areas", 40, 3.8, 0.3], ["Retail", "Barbershop", 25, 3.8, 0.3], ["Retail", "Beauty and nail salons", 25, 10, 0.6], ["Retail", "Pet shops (animal areas)", 10, 3.8, 0.9], ["Retail", "Supermarket", 8, 3.8, 0.3], ["Retail", "Coin-operated laundries", 20, 3.8, 0.6],
  ["Sports and entertainment", "Gym, sports arena (play area)", 7, 10, 0.9], ["Sports and entertainment", "Spectator areas", 150, 3.8, 0.3], ["Sports and entertainment", "Swimming (pool and deck)", null, 0, 2.4], ["Sports and entertainment", "Disco/dance floors", 100, 10, 0.3], ["Sports and entertainment", "Health club/aerobics room", 40, 10, 0.3], ["Sports and entertainment", "Health club/weight rooms", 10, 10, 0.3], ["Sports and entertainment", "Bowling alley (seating)", 40, 5, 0.6], ["Sports and entertainment", "Gambling casinos", 120, 3.8, 0.9], ["Sports and entertainment", "Game arcades", 20, 3.8, 0.9], ["Sports and entertainment", "Stages, studios", 70, 5, 0.3],
];

export const VBBL_2025 = [
  ['Assembly uses', 'space with non-fixed seats', 0.75], ['Assembly uses', 'stages for theatrical performances', 0.75], ['Assembly uses', 'space with non-fixed seats and tables', 0.95], ['Assembly uses', 'standing space', 0.40],
  ['Assembly uses', 'stadia and grandstands', 0.60], ['Assembly uses', 'bowling alleys, pool and billiard rooms', 9.30], ['Assembly uses', 'classrooms', 1.85], ['Assembly uses', 'school shops and vocational rooms', 9.30],
  ['Assembly uses', 'reading or writing rooms or lounges', 1.85], ['Assembly uses', 'dining, beverage and cafeteria space', 1.20], ['Assembly uses', 'laboratories in schools', 4.60], ['Assembly uses', 'library stack areas (without reading areas)', 9.30],
  ['Assembly uses', 'exercise rooms without equipment', 1.40], ['Assembly uses', 'exercise rooms with equipment', 4.60],
  ['Care, treatment or detention uses', 'care, treatment and sleeping room areas', 10.00], ['Care, treatment or detention uses', 'detention quarters', 11.60],
  ['Residential uses', 'dormitories', 4.60],
  ['Business and personal services uses', 'personal services shops', 4.60], ['Business and personal services uses', 'offices', 9.30],
  ['Mercantile uses', 'basements and first storeys', 3.70], ['Mercantile uses', 'second storeys with a principal entrance from a pedestrian thoroughfare or a parking area', 3.70], ['Mercantile uses', 'other storeys', 5.60],
  ['Industrial uses', 'manufacturing or process rooms', 4.60], ['Industrial uses', 'storage garages', 46.00], ['Industrial uses', 'storage spaces (warehouse)', 28.00], ['Industrial uses', 'aircraft hangars', 46.00],
  ['Other uses', 'cleaning and repair goods', 4.60], ['Other uses', 'kitchens', 9.30], ['Other uses', 'storage', 46.00], ['Other uses', 'public corridors intended for occupancies in addition to pedestrian travel', 3.70],
];

// A figure as a zone's people: ASHRAE's density (people per m2), or VBBL's occupant load (the area over
// its area per person, rounded up: the table gives a minimum count, the rounding is the tool's).
export const ashraePeople = (row, area) => (row[2] / 100) * area;
export const vbblPeople = (row, area) => Math.ceil(area / row[2] - 1e-9);
// The tool's own record of the figure a zone's people were set from (NVV:ZoneUse, named as the zone):
// { src: 'ashrae' | 'vbbl' | 'custom', use (the category or use; for custom, the figure it was changed
// from, if any) }; none: custom. And its outdoor air rates' (NVV:ZoneAir): { src: 'ashrae' | 'custom', use }.
export const USE_TYPE = 'NVV:ZoneUse';
export const AIR_TYPE = 'NVV:ZoneAir';
// A zone's Max (NVV:ZoneMax, named as the zone): the most people it may hold, { src: 'vbbl' | 'custom',
// use (for vbbl, 'vbbl|' and the use), people }. None: its Typical (the People object) is the most.
export const MAX_TYPE = 'NVV:ZoneMax';
// A zone's lighting setting (NVV:ZoneLights, named as the zone): { asDrawn (EnergyPlus given the
// fittings' watts, no more than Typical, in place of the template's), dim (an on order's arrays dim
// together; false: whole fittings switch on in turn) }. None: { asDrawn: false, dim: true }.
export const LIGHTS_TYPE = 'NVV:ZoneLights';
// A zone's activity (NVV:ZoneActivity, named as the zone): { min, typ, max (keys of occupancy.js
// ACTIVITIES), schedule (a 0-2 profile's Schedule:Year: 0 Min, 1 Typical, 2 Max; none: Typical all day) }.
// None: the model's own activity schedule.
export const ACTIVITY_TYPE = 'NVV:ZoneActivity';
