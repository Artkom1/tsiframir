/**
 * NUMEROLOGY CALCULATOR SYSTEM
 * Main initialization file
 */

(function() {
  'use strict';

  /**
   * Initialize calculator system when DOM is ready
   */
  const initCalculators = () => {
    const container = document.querySelector('.center-of-codes');
    if (!container || typeof CalculatorCore === 'undefined' || typeof CalculatorRegistry === 'undefined'
      || typeof CalculatorValidation === 'undefined' || typeof CalculatorUI === 'undefined') return;

    try {
      if (!CalculatorUI.init()) return;
      container.dataset.ready = 'true';
      exposeCalculators();
    } catch (error) {
      console.error('Error initializing Calculator UI:', error);
    }
  };

  function exposeCalculators() {
    // Also set up window.NumerologyCalculator for global access
    window.NumerologyCalculator = {
      // Core modules
      Core: CalculatorCore,
      Registry: CalculatorRegistry,
      UI: CalculatorUI,
      Validation: CalculatorValidation,
      Test: window.CalculatorTest || null,

      // Utility functions
      execute: (calculatorId, inputs) => CalculatorRegistry.executeCalculation(calculatorId, inputs),
      getInterpretation: (code) => CalculatorCore.getInterpretation(code),
      validate: (fieldName, value) => CalculatorValidation.validateField(fieldName, value),

      // Phase 2 & 3 specific functions
      compatibility: (p1, p2) => CalculatorCore.calculateCompatibility(p1, p2),
      analyzeWord: (word) => CalculatorCore.calculateByWordCode(word),
      lifeCycles: (day, month, year) => CalculatorCore.calculateLifeCycles(day, month, year),
      passport: (series, number) => CalculatorCore.calculatePassportAnalysis(series, number)
    };
  }

  /**
   * Wait for DOM ready and all scripts loaded
   */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCalculators);
  } else {
    // DOM is already loaded
    initCalculators();
  }
})();
