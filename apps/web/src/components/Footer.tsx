import { Link } from 'react-router-dom'
import { Footer as UIFooter, type LinkRenderer, type NavLink } from '@modular-house/ui'
import { HOW_WE_BUILD_FOOTER_LABEL, HOW_WE_BUILD_PATH } from '../data/how-we-build-links'

// Mirrors @modular-house/ui's own (unexported) default NAV_LINKS, with a
// "How we build" entry after "House Extensions" (specs/014-info-page/
// implementation-script.md, section "Worklist", task T19) and a trailing
// "Cookie Policy" entry (T086, N4/FR-005). FooterProps.navLinks
// replaces rather than merges the library's default list, and the default
// array is not exported for reuse, so the marketing entries are restated
// here — this is the one Open-Closed extension point the shared Footer
// exposes without touching @modular-house/ui itself (out of scope).
const FOOTER_NAV_LINKS: NavLink[] = [
  { id: 'home', label: 'Home', url: '/' },
  { id: 'garden-rooms', label: 'Garden Rooms', url: '/garden-rooms' },
  { id: 'house-extensions', label: 'House Extensions', url: '/house-extensions' },
  // Information page on the structure (specs/014-info-page/plan.md, section "3.1 Reused", Footer row)
  { id: 'how-we-build', label: HOW_WE_BUILD_FOOTER_LABEL, url: HOW_WE_BUILD_PATH },
  { id: 'gallery', label: 'Gallery', url: '/gallery' },
  { id: 'about', label: 'About Us', url: '/about' },
  { id: 'contact', label: 'Contact Us', url: '/contact' },
  { id: 'cookie-policy', label: 'Cookie Policy', url: '/cookie-policy' },
]

function Footer() {
  // Render Link helper
  const renderLink: LinkRenderer = (props) => {
    const { href, children, className, onClick, ...rest } = props;
    return (
      <Link to={href} className={className} onClick={onClick} {...rest}>
        {children}
      </Link>
    );
  };
  
  return (
    <div>
      <UIFooter renderLink={renderLink} navLinks={FOOTER_NAV_LINKS} />
    </div>
  )
}

export default Footer