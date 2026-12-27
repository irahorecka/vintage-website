import { useEffect, useRef, useState } from 'react';

import _ from 'lodash';

const capitalize = (text = '', mode = 'title', exceptions = []) => {
  const isAllUpper = (word) => word === word.toUpperCase(); // Detect fully uppercase words

  switch (mode) {
    case 'title':
      return text
        .split(' ')
        .map((word) => {
          const upperWord = word.toUpperCase();

          if (exceptions.includes(upperWord)) {
            return upperWord; // Keep exceptions fully uppercase
          }

          if (isAllUpper(word)) {
            // Convert fully uppercase words to title case
            return _.capitalize(word.toLowerCase());
          }

          return _.capitalize(word); // General case: capitalize first letter
        })
        .join(' ');
    case 'first':
      return _.capitalize(text.toLowerCase());
    default:
      return text;
  }
};

const PROTEIN_API_URL = 'https://irahorecka.com/api/protein';
const DEFAULT_PDB_ID = '6MP4';
const LOAD_ERROR = 'Couldn’t load this protein. Please try again.';

// Scrolling over the viewer should scroll the page, not zoom the model.
const keepWheelForPage = (container) =>
  container.addEventListener('wheel', (event) => event.stopPropagation(), {
    capture: true,
    passive: true,
  });

const showStructure = (viewer, structure) => {
  viewer.removeAllModels();
  viewer.addModel(structure, 'cif');
  viewer.setStyle({}, { cartoon: { color: 'spectrum' } });
  viewer.zoomTo();
  viewer.render();
};

const ProteinViewer = () => {
  // A new object per search, so that repeating a search retries it.
  const [request, setRequest] = useState({ keyword: DEFAULT_PDB_ID });
  const [query, setQuery] = useState('');
  const [protein, setProtein] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const containerRef = useRef(null);
  const viewerRef = useRef(null);

  useEffect(() => {
    let isStale = false;

    const loadProtein = async () => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const params = new URLSearchParams({ keyword: request.keyword });
        const response = await fetch(`${PROTEIN_API_URL}?${params}`);
        const data = await response.json();
        if (response.status === 404 && data.detail) {
          if (!isStale) setErrorMessage(data.detail);
          return;
        }
        if (!response.ok) throw new Error(`Protein API: ${response.status}`);

        const file = await fetch(
          `https://files.rcsb.org/download/${data.metadata.pdb_id}.cif`
        );
        if (!file.ok) throw new Error(`Structure file: ${file.status}`);
        const structure = await file.text();
        // Loaded on demand to keep 3Dmol.js out of the main bundle
        const $3Dmol = await import('3dmol');
        if (isStale) return;

        if (!viewerRef.current) {
          viewerRef.current = $3Dmol.createViewer(containerRef.current, {
            backgroundColor: 'white',
          });
          keepWheelForPage(containerRef.current);
        }
        showStructure(viewerRef.current, structure);
        setProtein(data.metadata);
      } catch (error) {
        console.error('Error loading protein:', error);
        if (!isStale) setErrorMessage(LOAD_ERROR);
      } finally {
        if (!isStale) setIsLoading(false);
      }
    };

    loadProtein();
    return () => {
      isStale = true;
    };
  }, [request]);

  const handleSearch = () => {
    const keyword = query.trim();
    if (keyword) setRequest({ keyword });
  };

  const renderSummary = () => {
    const field = (value) => (protein ? value : 'Loading...');

    return (
      <div className="card-container">
        <div className="card-body">
          <p className="one-line">
            <b>PDB ID: </b> {field(protein?.pdb_id)}
          </p>
          <p className="three-lines">
            <b>Protein Name: </b>{' '}
            {field(protein?.protein_name || 'No protein name available')}
          </p>
          <p className="two-lines">
            <b>Class: </b>{' '}
            {field(capitalize(protein?.keywords || 'No keywords available'))}
          </p>
          <p className="two-lines">
            <b>Experimental Method: </b>{' '}
            {field(
              capitalize(
                protein?.experimental_method || 'Unknown experimental method'
              )
            )}
          </p>
          <p className="one-line">
            <b>Resolution: </b>{' '}
            {field(
              protein?.resolution != null
                ? `${protein.resolution} Å`
                : 'Not available'
            )}
          </p>
          <p className="one-line">
            <b>Year: </b> {field(protein?.year ?? 'N/A')}
          </p>
          <p className="two-lines">
            <b>Authors: </b>{' '}
            {field(protein?.authors?.join(', ') || 'No authors available')}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="protein-explorer-container">
      <div className="description-container">
        <h3>
          Explore the <i>3D Protein World</i>
        </h3>
        <p>
          Genes act as blueprints for molecular machines called proteins.
          Explore detailed 3D protein structures from{' '}
          <a
            href="https://www.rcsb.org/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="RCSB Protein Data Bank"
          >
            RCSB Protein Data Bank
          </a>
          .
        </p>
        <div className="query-control-bar">
          <input
            type="text"
            className="query-search-input"
            placeholder="Enter keywords (e.g., lactase)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleSearch();
              }
            }}
            aria-label="Enter keyword"
          />
          <button
            className="query-button retro-button"
            onClick={handleSearch}
            disabled={isLoading}
          >
            {isLoading ? 'Loading...' : 'Search'}
          </button>
        </div>
        {(protein || isLoading) && renderSummary()}
        {errorMessage && (
          <p role="alert" style={{ color: 'red' }}>
            {errorMessage}
          </p>
        )}
      </div>

      <div className="viewer-container">
        <div id="pymol-viewer" ref={containerRef}>
          {isLoading && !protein && (
            <div className="loading-text">Loading viewer...</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProteinViewer;
