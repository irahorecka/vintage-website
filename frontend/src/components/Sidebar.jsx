import { useState } from 'react';
import ProfileImageWithFortune from './ProfileImageWithFortune';
import RetroButton from './RetroButton';

import CV from '../assets/ira-horecka-cv.pdf';

const Sidebar = () => {
  const links = [
    {
      name: 'LinkedIn',
      url: 'https://www.linkedin.com/in/ira-horecka-3a8877128/',
    },
    { name: 'GitHub', url: 'https://github.com/irahorecka' },
    {
      name: 'Google Scholar',
      url: 'https://scholar.google.ca/citations?user=RYufrIkAAAAJ&hl=en',
    },
    {
      name: 'Stack Overflow',
      url: 'https://stackoverflow.com/users/10500424/irahorecka',
    },
    { name: 'Mail', url: 'mailto:ira.horecka@yahoo.com' },
  ];

  // Automatically set the first link as the default selected option
  const [selectedLink, setSelectedLink] = useState(links[0].url);

  const handleGoClick = () => {
    if (selectedLink) {
      if (selectedLink.startsWith('mailto:')) {
        window.location.href = selectedLink;
        return;
      }
      window.open(selectedLink, '_blank', 'noopener,noreferrer');
    }
  };

  const handleCVClick = () => {
    window.open(CV, '_blank', 'noopener,noreferrer'); // Open the CV in a new tab
  };

  // Handle selection change in the dropdown
  const handleSelectChange = (e) => {
    setSelectedLink(e.target.value);
  };

  return (
    <div className="sidebar">
      <div className="sidebar-group">
        {/* Profile Section */}
        <ProfileImageWithFortune />
      </div>
      <div className="sidebar-group">
        <h2 className="name">Ira Horecka</h2>
        <RetroButton text="Résumé" onClick={handleCVClick} />
      </div>

      <div className="divider"></div>
      <div className="sidebar-group">
        <a href="#home">Home</a>
        <a href="#ast">AST</a>
        <a href="#web">Web</a>
        <a href="#coding">Coding</a>
        <a href="#publications">Publications</a>
      </div>

      <div className="divider"></div>
      <div className="sidebar-group">
        <h2>Find Me Elsewhere</h2>

        {/* Dropdown for selecting a link */}
        <div className="vintage-window">
          <select
            className="vintage-dropdown"
            aria-label="Find me elsewhere"
            onChange={handleSelectChange}
            value={selectedLink}
            size="5"
          >
            {links.map((link, index) => (
              <option key={index} value={link.url}>
                {link.name}
              </option>
            ))}
          </select>

          {/* Go Button */}
          <div className="retro-button-container">
            <RetroButton text="Go" onClick={handleGoClick} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
