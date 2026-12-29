import { useEffect, useRef, useState } from 'react';
import { SERVICES, type NavGroup } from '../scenes';

interface NavbarProps {
  active: NavGroup;
  tucked: boolean;
  onNavigate: (sceneId: string) => void;
}

export function Navbar({ active, tucked, onNavigate }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleLinkClick = (sceneId: string) => {
    setMenuOpen(false);
    onNavigate(sceneId);
  };

  return (
    <header className={`site-header${tucked && !menuOpen ? ' is-tucked' : ''}`}>
      <a
        href="#hero"
        className="brand-link"
        aria-label="Nobi Corporation"
        onClick={(e) => {
          e.preventDefault();
          handleLinkClick('hero');
        }}
      >
        <img src="/images/logo.png" alt="" width={64} height={58} />
      </a>

      <nav className="site-nav" aria-label="Primary navigation">
        <a
          href="#hero"
          className={`nav-link${active === 'home' ? ' is-active' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('hero');
          }}
        >
          Home
        </a>

        <div className="nav-item" ref={dropdownRef}>
          <button
            type="button"
            className={`nav-link${active === 'business' ? ' is-active' : ''}`}
            aria-expanded={menuOpen}
           
            aria-controls="business-dropdown-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            Business
            <span className="nav-caret" aria-hidden="true">
              &#9662;
            </span>
          </button>

          {menuOpen && (
            <ul
              id="business-dropdown-menu"
              className="nav-dropdown"
              aria-label="Services"
            >
              {SERVICES.map((service) => (
                <li key={service.id}>
                  <button
                    type="button"
                    className="dropdown-link"
                    onClick={() => handleLinkClick(service.id)}
                  >
                    {service.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <a
          href="#about"
          className={`nav-link${active === 'about' ? ' is-active' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('about');
          }}
        >
          About
        </a>

        <a
          href="#contact"
          className={`nav-link${active === 'contact' ? ' is-active' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('contact');
          }}
        >
          Contact
        </a>
      </nav>
    </header>
  );
}
