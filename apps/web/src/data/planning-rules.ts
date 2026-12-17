/**
 * Planning Rules -- Single Source of Truth for Planning Permission Advice
 * =============================================================================
 *
 * PURPOSE:
 * Holds the size limits for development that is exempt from planning permission
 * in Ireland, together with the customer-facing copy that quotes them. Pages,
 * FAQs, product descriptions and structured data all import from this file, so
 * a change in the rules is made once.
 *
 * SOURCES (checked 17 December 2026; in force since 27 July 2026):
 * - S.I. No. 338 of 2026, Class 1: rear extensions up to 45 m2 in total.
 * - S.I. No. 338 of 2026, Class 3: garden structures up to 30 m2 in total. This
 *   class excludes structures used for human habitation.
 * - S.I. No. 340 of 2026, Class 3A: a detached house of 32 to 45 m2 in the rear
 *   garden. This class ends on 31 December 2030.
 *
 * CONSTRAINTS:
 * - No React imports. The file is shared by the browser bundle and the Node.js
 *   build scripts (see tsconfig.node.json).
 * - FAQ answers are also published as FAQPage schema, which must match the
 *   visible text exactly. Both must use the constants below.
 *
 * =============================================================================
 */


/* =============================================================================
   SECTION 1: SIZE LIMITS
   ============================================================================= */

/** Floor area limits in square metres for exempted development. */
export const PLANNING_LIMITS_M2 = {
  /** Combined area of garden structures, such as offices, gyms and sheds. */
  gardenRoomMax: 30,
  /** Smallest detached garden home that can be exempt. */
  gardenHomeMin: 32,
  /** Largest garden home, counting existing garden structures. */
  gardenHomeMax: 45,
  /** Combined area of rear extensions, counting earlier extensions. */
  rearExtensionMax: 45,
} as const;

const { gardenRoomMax, gardenHomeMin, gardenHomeMax, rearExtensionMax } = PLANNING_LIMITS_M2;

/** Official summary of the 2026 exemptions, published by South Dublin County Council. */
export const PLANNING_SOURCE_URL =
  'https://www.sdcc.ie/en/services/planning-building-control/exempted-development/new-exemptions-27-07-26/';


/* =============================================================================
   SECTION 2: PAGE COPY
   ============================================================================= */

/** Announcement shown with the product showcase. */
export const PLANNING_LEGISLATION_NOTE =
  `As of July 2026, Ireland's planning rules just got a lot more generous for garden buildings. Standard garden rooms are now exempt up to ${gardenRoomMax}m\u00B2 (up from 25m\u00B2) \u2014 and for the first time, livable garden homes between ${gardenHomeMin}m\u00B2 and ${gardenHomeMax}m\u00B2 can be built without a full planning application too, but subject to meeting the regulation's conditions.`;

/** Body of the planning information dialog on the garden rooms page. */
export const PLANNING_INFO_BODY =
  `Under Irish planning rules in force since July 2026, garden rooms up to ${gardenRoomMax}m\u00B2 and garden homes from ${gardenHomeMin}m\u00B2 to ${gardenHomeMax}m\u00B2 are exempt from planning permission when they meet certain conditions. Existing sheds and other garden structures count towards these limits. We will confirm what applies to your site during our initial survey.`;

/** Size ranges listed in the planning information dialog. */
export const PLANNING_STATUS_ITEMS: Array<{ label: string; status: 'active'; tag: string }> = [
  { label: `Up to ${gardenRoomMax}m\u00B2`, status: 'active', tag: 'Exempt' },
  { label: `${gardenHomeMin}m\u00B2 to ${gardenHomeMax}m\u00B2`, status: 'active', tag: 'Exempt' },
];


/* =============================================================================
   SECTION 3: FAQ ANSWERS
   ============================================================================= */

/** General answer on the home page, covering garden rooms and extensions. */
export const HOME_PLANNING_ANSWER =
  `Most of our projects are "Exempted Developments" and do not require planning permission. This typically applies to garden rooms up to ${gardenRoomMax}m\u00B2, garden homes from ${gardenHomeMin}m\u00B2 to ${gardenHomeMax}m\u00B2 and single-storey rear extensions up to ${rearExtensionMax}m\u00B2, subject to conditions such as height, placement and remaining garden space. We will confirm your specific compliance during our initial site survey.`;

/** Detailed answer on the garden rooms page. */
export const GARDEN_ROOM_PLANNING_ANSWER =
  `Under Irish planning rules in force since July 2026, garden rooms up to ${gardenRoomMax} square metres are generally exempt from planning permission, provided they meet conditions on height (4 m for a tiled or slated pitched roof, 3 m for any other roof), placement, use and remaining garden space. Garden homes from ${gardenHomeMin} to ${gardenHomeMax} square metres can also be exempt. They must be in the rear garden of the owner's main residence, be used together with the main house, and be notified to the local planning authority at least 14 days before work starts, among other conditions. Existing sheds and other garden structures count towards these limits. We will confirm what applies to your site during our initial survey.`;

/** Detailed answer on the house extensions page. */
export const HOUSE_EXTENSION_PLANNING_ANSWER =
  `In Ireland, certain house extensions may qualify as exempted development under the Planning and Development Act. Generally, single-storey rear extensions up to ${rearExtensionMax} square metres are exempt, counting any previous extensions and subject to conditions on height, boundary setbacks, and remaining garden space. Our Dublin-based team assesses your property and handles the full planning process if a formal application is required.`;
