import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

const DEFAULT_CODE =
  'def fibonacci(n): return n if n <= 1 else fibonacci(n - 1) + fibonacci(n - 2)';

const AstVisualizer = () => {
  const [astData, setAstData] = useState(null); // Stores the AST metadata
  const [inputCode, setInputCode] = useState(DEFAULT_CODE);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadAst = useCallback(async (code) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await axios.get(
        'https://irahorecka.com/api/ast/visualize',
        { params: { input_code: code } }
      );
      setAstData(response.data);
    } catch (error) {
      console.error('Error generating AST:', error);
      setErrorMessage('Couldn’t draw that. Check the expression or try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAst(DEFAULT_CODE);
  }, [loadAst]);

  const canSubmit = !isLoading && inputCode.trim() !== '';

  const handleSubmit = () => {
    if (canSubmit) loadAst(inputCode);
  };

  // Handle Enter key press
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault(); // Prevent default input behavior
      handleSubmit();
    }
  };

  return (
    <div className="ast-visualizer-container">
      <div className="section-header">
        <h2>Abstract Syntax Tree Visualizer</h2>
      </div>
      <div className="ast-visualizer-text">
        <p>
          Explore Python Abstract Syntax Trees (AST) with a{' '}
          <a
            href="https://github.com/irahorecka/astree"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="AST visualization tool repository"
          >
            visualization tool
          </a>{' '}
          I developed. ASTs trace how Python code is parsed and executed. Enter
          a Python expression to see its AST structure.
        </p>
      </div>

      {/* Image Display Area */}
      <div className="ast-image-container">
        {isLoading && !astData && (
          <div className="loading-placeholder">Loading AST...</div>
        )}
        {astData && (
          <img
            src={`https://irahorecka.com/${astData.file_path}`}
            alt="Abstract Syntax Tree"
            className="ast-image"
            style={{
              maxWidth: '100%',
              maxHeight: '600px',
              objectFit: 'contain',
            }} // Ensure it fits within the container
          />
        )}
      </div>

      {/* Input and Button Area */}
      <div className="ast-control-bar">
        <input
          type="text"
          className="ast-input"
          aria-label="Python expression"
          placeholder="Enter a Python expression (e.g., x = 3; y = 4; x * y - x ** y)"
          value={inputCode}
          onChange={(e) => setInputCode(e.target.value)}
          onKeyDown={handleKeyDown} // Trigger submission on Enter
          style={{
            fontSize: '0.9rem',
            fontFamily: 'monospace',
          }}
        />
        <button
          className="ast-button retro-button"
          onClick={handleSubmit}
          disabled={!canSubmit}
        >
          {isLoading ? 'Loading...' : 'Generate AST'}
        </button>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div role="alert" style={{ color: 'red', marginTop: '10px' }}>
          {errorMessage}
        </div>
      )}
    </div>
  );
};

export default AstVisualizer;
