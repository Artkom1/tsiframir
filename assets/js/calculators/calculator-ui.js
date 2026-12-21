/**
 * CALCULATOR UI
 * DOM rendering and event handling
 */

const CalculatorUI = (() => {
  let currentCalculatorId = 'personalMatrix';
  let lastResult = null;
  const invalidateResult = () => {
    if (!lastResult && !analysisRequest) return;
    lastResult = null;
    renderEmpty(document.querySelector('.result-area'));
  };
  let analysisRequest;

  const cancelAnalysis = () => {
    analysisRequest?.abort();
    analysisRequest = null;
  };

  const trackCalculator = (eventName) => {
    if (typeof window.tsiframirTrack === 'function') {
      window.tsiframirTrack(eventName, { calculator_id: currentCalculatorId });
    }
  };

  /**
   * Render module selector (tabs)
   */
  const renderModuleSelector = (container) => {
    const calculators = CalculatorRegistry.getAllCalculators(true);

    container.innerHTML = `
      <select class="calculator-select" aria-label="Выберите расчёт">
        ${calculators.map(calc => `<option value="${calc.id}">${calc.title}</option>`).join('')}
      </select>
      ${calculators.map((calc, i) => `
        <button type="button" class="module-tab" data-calculator="${calc.id}">
          <span aria-hidden="true">0${i + 1}</span> ${calc.title}
        </button>`).join('')}`;
    container.querySelector('select').addEventListener('change', event => switchCalculator(event.target.value, container));
    container.querySelectorAll('.module-tab').forEach(btn => {
      btn.addEventListener('click', () => switchCalculator(btn.dataset.calculator, container));
    });
    syncSelection(container);
  };

  const syncSelection = (container) => {
    const calculator = CalculatorRegistry.getCalculator(currentCalculatorId);
    container.querySelector('select').value = currentCalculatorId;
    container.querySelectorAll('.module-tab').forEach(btn => {
      const active = btn.dataset.calculator === currentCalculatorId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    document.getElementById('calculator-title').textContent = calculator.title;
    document.getElementById('calculator-description').textContent = calculator.description;
  };

  const switchCalculator = (calculatorId, selectorContainer = document.querySelector('.module-selector')) => {
    if (calculatorId === currentCalculatorId || !CalculatorRegistry.getCalculator(calculatorId)) return;
    currentCalculatorId = calculatorId;
    lastResult = null;
    syncSelection(selectorContainer);
    const form = document.querySelector('.calculator-form');
    renderForm(form, currentCalculatorId);
    renderEmpty(document.querySelector('.result-area'));
    form.dispatchEvent(new CustomEvent('calculation:change', { bubbles: true }));
  };

  /**
   * Parse compact date-name format: "30.07.1982 Петров Иван Иванович"
   */
  const parseDateName = (str) => {
    if (!str) return null;
    const parts = str.trim().split(/\s+/);
    if (parts.length < 3) return null;

    const dateParts = parts[0].split('.');
    if (dateParts.length !== 3 || !dateParts.every(part => /^[0-9]+$/.test(part))) return null;

    const day = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10);
    const year = parseInt(dateParts[2], 10);

    if (isNaN(day) || isNaN(month) || isNaN(year)) return null;
    if (day < 1 || day > 31) return null;
    if (month < 1 || month > 12) return null;
    if (year < 1900 || year > new Date().getFullYear()) return null;

    const surname = parts[1];
    const name = parts[2];
    const patronymic = parts[3] || '';

    // Validate that parts are Cyrillic only
    const cyrillic = /^[А-Яа-яЁё-]*$/.test(surname + name + patronymic);
    if (!cyrillic) return null;

    return { day, month, year, surname, name, patronymic };
  };

  /**
   * Connect dynamic labels, inputs, hints and validation messages for assistive
   * technologies. The calculator configurations are trusted local data.
   */
  const enhanceFormAccessibility = (container, calculatorId) => {
    container.querySelectorAll('.form-group').forEach((group) => {
      const input = group.querySelector('.form-input[name]');
      if (input && (input.type === 'number' || ['series', 'number'].includes(input.name))) input.inputMode = 'numeric';
      if (!input) return;

      const safeCalculatorId = calculatorId.replace(/[^a-zA-Z0-9_-]/g, '-');
      const safeFieldName = input.name.replace(/[^a-zA-Z0-9_-]/g, '-');
      const inputId = `calculator-${safeCalculatorId}-${safeFieldName}`;
      const errorId = `${inputId}-error`;
      const hint = group.querySelector('.form-hint');
      const error = group.querySelector(`[data-field="${input.name}"]`);

      input.id = inputId;
      input.setAttribute('aria-invalid', 'false');

      const label = group.querySelector('.form-label');
      if (label) label.htmlFor = inputId;

      const describedBy = [];
      if (hint) {
        hint.id = `${inputId}-hint`;
        describedBy.push(hint.id);
      }
      if (error) {
        error.id = errorId;
        error.setAttribute('role', 'alert');
        describedBy.push(errorId);
      }
      if (describedBy.length) input.setAttribute('aria-describedby', describedBy.join(' '));
    });
  };

  /**
   * Render dynamic form based on calculator config
   */
  const renderForm = (container, calculatorId) => {
    const calculator = CalculatorRegistry.getCalculator(calculatorId);

    if (!calculator) {
      console.error('Calculator not found:', calculatorId);
      container.innerHTML = '<p class="form-error">Калькулятор не найден</p>';
      return;
    }

    let formHTML = '';

    // Special form for personal matrix calculator
    if (calculatorId === 'personalMatrix') {
      formHTML = `
        <div class="form-section-group">
          <h3>Дата рождения</h3>
          <div class="form-group">
            <label class="form-label">День</label>
            <input type="number" class="form-input" name="day" min="1" max="31" placeholder="01-31" required />
            <span class="form-error hidden" data-field="day"></span>
          </div>
          <div class="form-group">
            <label class="form-label">Месяц</label>
            <input type="number" class="form-input" name="month" min="1" max="12" placeholder="01-12" required />
            <span class="form-error hidden" data-field="month"></span>
          </div>
          <div class="form-group">
            <label class="form-label">Год</label>
            <input type="number" class="form-input" name="year" min="1900" max="2100" placeholder="1990" required />
            <span class="form-error hidden" data-field="year"></span>
          </div>
        </div>

        <div class="form-section-group">
          <h3>Полное имя</h3>
          <div class="form-group">
            <label class="form-label">Фамилия</label>
            <input type="text" class="form-input" name="surname" placeholder="Иванов" required />
            <span class="form-error hidden" data-field="surname"></span>
          </div>
          <div class="form-group">
            <label class="form-label">Имя</label>
            <input type="text" class="form-input" name="name" placeholder="Сергей" required />
            <span class="form-error hidden" data-field="name"></span>
          </div>
          <div class="form-group">
            <label class="form-label">Отчество <span class="hint">(необязательно)</span></label>
            <input type="text" class="form-input" name="patronymic" placeholder="Николаевич" />
            <span class="form-error hidden" data-field="patronymic"></span>
          </div>
        </div>
      `;

      container.innerHTML = formHTML;

      // Add button
      container.innerHTML += `
        <div class="button-group">
          <button type="button" class="btn btn-primary" data-calculator="${calculatorId}">
            Построить матрицу
          </button>
        </div>
      `;

      enhanceFormAccessibility(container, calculatorId);

      const submitBtn = container.querySelector('.btn-primary');
      if (submitBtn) {
        submitBtn.removeEventListener('click', handleFormSubmit);
        submitBtn.addEventListener('click', handleFormSubmit);
      }
      return;
    }

    // Special compact form for compatibility calculator
    if (calculatorId === 'compatibility') {
      formHTML = `
        <div class="form-section-group">
          <h3>Человек 1</h3>
          <div class="form-group">
            <label class="form-label">ФИО и дата рождения</label>
            <input
              type="text"
              class="form-input"
              name="person1Data"
              placeholder="30.07.1982 Петров Иван Иванович"
              required
            />
            <span class="form-hint" style="font-size: 0.85rem; color: var(--muted); margin-top: 4px;">Формат: дата (ДД.ММ.ГГГГ) фамилия имя отчество</span>
            <span class="form-error hidden" data-field="person1Data"></span>
          </div>
        </div>

        <div class="form-section-group">
          <h3>Человек 2</h3>
          <div class="form-group">
            <label class="form-label">ФИО и дата рождения</label>
            <input
              type="text"
              class="form-input"
              name="person2Data"
              placeholder="15.03.1985 Иванова Анна Сергеевна"
              required
            />
            <span class="form-hint" style="font-size: 0.85rem; color: var(--muted); margin-top: 4px;">Формат: дата (ДД.ММ.ГГГГ) фамилия имя отчество</span>
            <span class="form-error hidden" data-field="person2Data"></span>
          </div>
        </div>
      `;

      container.innerHTML = formHTML;

      // Add button
      container.innerHTML += `
        <div class="button-group">
          <button type="button" class="btn btn-primary" data-calculator="${calculatorId}">
            Рассчитать совместимость
          </button>
        </div>
      `;

      enhanceFormAccessibility(container, calculatorId);

      const submitBtn = container.querySelector('.btn-primary');
      if (submitBtn) {
        submitBtn.removeEventListener('click', handleFormSubmit);
        submitBtn.addEventListener('click', handleFormSubmit);
        submitBtn.addEventListener('click', () => {
        });
      }
      return;
    }

    let currentSection = '';

    // Render input fields
    for (const [fieldName, fieldConfig] of Object.entries(calculator.inputs)) {
      const fieldType = fieldConfig.type || 'text';

      // Group fields for compatibility (person1, person2)
      const newSection = fieldName.includes('person')
        ? fieldName.substring(0, fieldName.indexOf('Day') || fieldName.indexOf('Month') || fieldName.indexOf('Year') || fieldName.indexOf('Name'))
        : '';

      if (newSection && newSection !== currentSection) {
        if (currentSection) formHTML += '</div>'; // Close previous group
        const personNum = newSection.includes('person1') ? '1' : '2';
        formHTML += `<div class="form-section-group"><h3>Человек ${personNum}</h3>`;
        currentSection = newSection;
      }

      if (fieldType === 'number') {
        formHTML += `
          <div class="form-group">
            <label class="form-label">
              ${fieldConfig.label}
              ${fieldConfig.required ? '' : '<span class="hint">(необязательно)</span>'}
            </label>
            <input
              type="number"
              class="form-input"
              name="${fieldName}"
              placeholder="${fieldConfig.placeholder || ''}"
              min="${fieldConfig.min || ''}"
              max="${fieldConfig.max || ''}"
              ${fieldConfig.required ? 'required' : ''}
            />
            <span class="form-error hidden" data-field="${fieldName}"></span>
          </div>
        `;
      } else {
        formHTML += `
          <div class="form-group">
            <label class="form-label">
              ${fieldConfig.label}
              ${fieldConfig.required ? '' : '<span class="hint">(необязательно)</span>'}
            </label>
            <input
              type="text"
              class="form-input"
              name="${fieldName}"
              placeholder="${fieldConfig.placeholder || ''}"
              ${fieldConfig.required ? 'required' : ''}
            />
            <span class="form-error hidden" data-field="${fieldName}"></span>
          </div>
        `;
      }
    }

    if (currentSection) formHTML += '</div>'; // Close last group

    // Add button
    formHTML += `
      <div class="button-group">
        <button type="button" class="btn btn-primary" data-calculator="${calculatorId}">
          Рассчитать
        </button>
      </div>
    `;

    container.innerHTML = formHTML;

    enhanceFormAccessibility(container, calculatorId);

    // Add click handler to submit button
    const submitBtn = container.querySelector('.btn-primary');
    if (submitBtn) {
      submitBtn.removeEventListener('click', handleFormSubmit);
      submitBtn.addEventListener('click', handleFormSubmit);

      // Test that the listener was attached
      submitBtn.addEventListener('click', () => {
      });
    } else {
      console.error('❌ Submit button not found');
    }
  };

  /**
   * Handle form submission
   */
  const handleFormSubmit = function(e) {
    e.preventDefault();

    // Find the form container
    const formContainer = e.target.closest('.calculator-form') || document.querySelector('.calculator-form');

    if (!formContainer) {
      console.error('❌ Form container not found');
      return;
    }

    const focusError = () => formContainer.querySelector('[aria-invalid="true"]')?.focus();

    // Autofill may change fields without an input event.
    invalidateResult();
    // Get all input fields
    const inputs = formContainer.querySelectorAll('input');
    const data = {};

    inputs.forEach(input => {
      data[input.name] = input.value;
    });


    // Special handling for compatibility calculator (parse compact format)
    if (currentCalculatorId === 'compatibility') {

      const person1Parsed = parseDateName(data.person1Data);
      const person2Parsed = parseDateName(data.person2Data);


      if (!person1Parsed) {
        showFieldError('person1Data', 'Неправильный формат. Используйте: 30.07.1982 Петров Иван Иванович');
        return focusError();
      }

      if (!person2Parsed) {
        showFieldError('person2Data', 'Неправильный формат. Используйте: 15.03.1985 Иванова Анна Сергеевна');
        return focusError();
      }

      for (const [field, person] of [['person1Data', person1Parsed], ['person2Data', person2Parsed]]) {
        const date = CalculatorValidation.validateDate(person.day, person.month, person.year);
        if (!date.valid) {
          showFieldError(field, date.error);
          return focusError();
        }
      }

      // Convert to registry format
      const newData = {
        person1Name: person1Parsed.surname + ' ' + person1Parsed.name,
        person1Day: person1Parsed.day,
        person1Month: person1Parsed.month,
        person1Year: person1Parsed.year,
        person2Name: person2Parsed.surname + ' ' + person2Parsed.name,
        person2Day: person2Parsed.day,
        person2Month: person2Parsed.month,
        person2Year: person2Parsed.year
      };


      // Replace data object with parsed data
      Object.keys(data).forEach(key => delete data[key]);
      Object.assign(data, newData);
    }

    // Validate
    const calculator = CalculatorRegistry.getCalculator(currentCalculatorId);

    if (!calculator) {
      console.error('Calculator not found:', currentCalculatorId);
      showError('Калькулятор не найден');
      return;
    }

    const validation = CalculatorValidation.validateForm(data, calculator.inputs);

    if (!validation.valid) {
      // Show errors
      for (const [fieldName, error] of Object.entries(validation.errors)) {
        showFieldError(fieldName, error);
      }
      return focusError();
    }

    if (data.day && data.month && data.year) {
      const date = CalculatorValidation.validateDate(Number(data.day), Number(data.month), Number(data.year));
      if (!date.valid) {
        showFieldError('day', date.error);
        formContainer.querySelector('[name="day"]').dataset.calendarError = 'true';
        return focusError();
      }
    }

    // Clear errors
    formContainer.querySelectorAll('.form-error').forEach((el) => {
      el.classList.add('hidden');
      el.textContent = '';
    });
    formContainer.querySelectorAll('.form-input').forEach((input) => {
      input.classList.remove('error');
      delete input.dataset.calendarError;
      input.setAttribute('aria-invalid', 'false');
    });

    trackCalculator('calculator_start');

    // Execute calculation
    const result = CalculatorRegistry.executeCalculation(currentCalculatorId, data);

    if (!result.success) {
      console.error('Calculation failed:', result.error);
      showError(result.error);
      return;
    }

    // Show result
    lastResult = result;
    const resultArea = document.querySelector('.result-area');
    renderResult(resultArea, result);
    trackCalculator('calculator_complete');

    resultArea.focus({ preventScroll: true });
    resultArea.scrollIntoView({ block: 'start' });
    resultArea.dispatchEvent(new CustomEvent('calculation:change', { bubbles: true }));
  };

  /**
   * Show field error
   */
  const showFieldError = (fieldName, error) => {
    const formContainer = document.querySelector('.calculator-form');
    const input = formContainer?.querySelector(`input[name="${fieldName}"]`);
    const errorEl = formContainer?.querySelector(`[data-field="${fieldName}"]`);

    if (input) {
      input.classList.add('error');
      delete input.dataset.calendarError;
      input.setAttribute('aria-invalid', 'true');
    }
    if (errorEl) {
      errorEl.textContent = error;
      errorEl.classList.remove('hidden');
    }
  };

  /**
   * Clear field error on input
   */
  const clearFieldError = (fieldName) => {
    const formContainer = document.querySelector('.calculator-form');
    const input = formContainer?.querySelector(`input[name="${fieldName}"]`);
    const errorEl = formContainer?.querySelector(`[data-field="${fieldName}"]`);

    if (input) {
      input.classList.remove('error');
      delete input.dataset.calendarError;
      input.setAttribute('aria-invalid', 'false');
    }
    if (errorEl) {
      errorEl.classList.add('hidden');
      errorEl.textContent = '';
    }
  };

  /**
   * Render personal matrix result (birth date + full name combined)
   */
  const renderPersonalMatrixResult = (container, result) => {
    const { destiny, personality, expression } = result.output;
    const { day, month, year, surname, name, patronymic } = result.inputs;

    const destinyInterp = INTERPRETATIONS_DB[destiny.number] || {};
    const personalityInterp = INTERPRETATIONS_DB[personality.number] || {};
    const expressionInterp = INTERPRETATIONS_DB[expression.number] || {};

    const html = `
      <div class="result-panel">
        <div class="result-header">
          <h3>Ваша персональная матрица</h3>
          <p style="font-size: 0.95rem; color: var(--text-light); margin-top: 8px;">${surname} ${name} ${patronymic ? patronymic : ''} • ${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}</p>
        </div>

        <!-- ТРИ ЧИСЛА МАТРИЦЫ -->
        <div class="interpretation-sections">
          <!-- ЧИСЛО СУДЬБЫ (ДАТА) -->
          <section class="interp-section">
            <h4>Число судьбы (по дате рождения)</h4>
            <div class="matrix-number">${destiny.number}</div>
            <p class="meaning-highlight">${destiny.meaning}</p>
            <p style="font-size: 0.95rem; color: var(--text-light); margin-top: 8px;">
              <strong>Миссия:</strong> Это ваш жизненный путь, основной урок и направление развития.
            </p>
            ${destinyInterp.description ? `<p>${destinyInterp.description}</p>` : ''}
          </section>

          <!-- ЧИСЛО ЛИЧНОСТИ (ИМЕНА) -->
          <section class="interp-section">
            <h4>Число личности (по ФИО)</h4>
            <div class="matrix-number">${personality.number}</div>
            <p class="meaning-highlight">${personality.meaning}</p>
            <p style="font-size: 0.95rem; color: var(--text-light); margin-top: 8px;">
              <strong>Характер:</strong> Это ваши врождённые качества, таланты и способности.
            </p>
            ${personalityInterp.description ? `<p>${personalityInterp.description}</p>` : ''}
          </section>

          <!-- ЧИСЛО ВЫРАЖЕНИЯ -->
          <section class="interp-section">
            <h4>Число выражения (внутреннее предназначение)</h4>
            <div class="matrix-number">${expression.number}</div>
            <p class="meaning-highlight">${expression.meaning}</p>
            <p style="font-size: 0.95rem; color: var(--text-light); margin-top: 8px;">
              <strong>Синтез:</strong> Это ваше истинное предназначение, результат слияния судьбы и характера.
            </p>
            ${expressionInterp.description ? `<p>${expressionInterp.description}</p>` : ''}
          </section>

          <!-- СИНЕРГИЯ -->
          <section class="interp-section" style="background: rgba(212, 184, 90, 0.05); border-radius: 8px; padding: 16px;">
            <h4>Синергия ваших чисел</h4>
            <p>
              Ваши три ключевых числа взаимодействуют, создавая уникальный паттерн.
              <strong>Число судьбы ${destiny.number}</strong> определяет стратегию вашей жизни,
              <strong>число личности ${personality.number}</strong> — тактику, а
              <strong>число выражения ${expression.number}</strong> — то, как вы будете воплощать свой потенциал в мире.
            </p>
          </section>
        </div>

        <!-- ТРАССИРОВКА РАСЧЁТА -->
        ${result.trace && result.trace.length > 0 ? `
          <details class="calculation-trace" style="margin-top: 24px; padding: 16px; background: rgba(0,0,0,0.02); border-radius: 8px; cursor: pointer;">
            <summary style="font-weight: 600; color: var(--text); cursor: pointer; user-select: none;">
              Как мы рассчитали вашу матрицу
            </summary>
            <div style="margin-top: 12px; font-size: 0.9rem; color: var(--text-light); line-height: 1.8;">
              ${result.trace.map(line => `<div>${line}</div>`).join('')}
            </div>
          </details>
        ` : ''}
      </div>
    `;

    container.innerHTML = html;
  };

  /**
   * Render word code analysis result
   */
  const renderWordCodeResult = (container, result) => {
    const { primary, secondary, meaning } = result.output;
    const interp = INTERPRETATIONS_DB[secondary] || {};

    const html = `
      <div class="result-panel">
        <div class="result-header">
          <h3>Анализ слова</h3>
        </div>

        <!-- ОСНОВНОЙ КОД -->
        <div class="interpretation-sections">
          <section class="interp-section">
            <h4>Цифровой код слова</h4>
            <div style="display: flex; gap: 20px; align-items: center; margin: 20px 0;">
              <div style="flex: 1;">
                <p style="font-size: 0.9rem; color: #666; margin: 0 0 10px 0;"><strong>Слово:</strong></p>
                <p style="font-size: 1.8rem; font-weight: bold; color: var(--gold-dark); margin: 0;">${result.inputs.word.toUpperCase()}</p>
              </div>
              <div style="text-align: center; padding: 15px; background: #f9f9f9; border-radius: 8px;">
                <p style="font-size: 0.85rem; color: var(--muted); margin: 0 0 5px 0;">Итоговый код</p>
                <p style="font-size: 2.5rem; font-weight: bold; color: var(--gold-dark); margin: 0;">${secondary}</p>
              </div>
            </div>
            ${primary !== secondary ? `<p style="color: #666; font-size: 0.9rem;">Промежуточный результат: <strong>${primary}</strong> → <strong>${secondary}</strong></p>` : ''}
          </section>

          <!-- ЗНАЧЕНИЕ КОДА -->
          <section class="interp-section">
            <h4>Значение числа ${secondary}</h4>
            <p style="font-size: 1.1rem; font-weight: 500; color: var(--blue); margin: 15px 0;">${meaning}</p>
            <p>${interp.description || 'Это число содержит глубокую энергию и множество граней для исследования.'}</p>
            ${interp.lifeLesson ? `<p style="margin-top: 15px;"><em><strong>Жизненный урок:</strong> "${interp.lifeLesson}"</em></p>` : ''}
          </section>

          <!-- РАСШИРЕННЫЙ АНАЛИЗ -->
          <section class="interp-section ai-button-section">
            <button class="btn btn-ai" data-number="${secondary}" data-type="${result.method}">
              Получить расширенный анализ
            </button>
            <p style="font-size: 0.9rem; color: var(--muted); margin-top: 12px; text-align: center;">
              Более подробный анализ с практическими рекомендациями
            </p>
          </section>
        </div>

        <!-- РАСЧЁТНЫЙ ШАГ ЗА ШАГОМ -->
        <div class="calculation-trace">
          <details>
            <summary>Как мы считали</summary>
            <ol class="trace-steps">
              ${result.trace.map((step) => `<li>${step}</li>`).join('')}
            </ol>
          </details>
        </div>
      </div>
    `;

    container.innerHTML = html;
    attachAIButtonHandlers(container);
  };

  /**
   * Render compatibility result
   */
  const renderCompatibilityResult = (container, result) => {
    const { person1, person2, compatibility, extendedAnalysis } = result.output;
    const { percent, level, description } = compatibility;
    const { matrixScores, unionType, energyBalance, favorableMonths, phases, lessons } = extendedAnalysis || {};

    const html = `
      <div class="result-panel">
        <div class="result-header">
          <h3>Анализ совместимости двух людей</h3>
          <p style="color: #666; font-size: 0.9rem; margin-top: 8px;">Профессиональный нумерологический анализ</p>
        </div>

        <!-- 1. ОСНОВНОЙ ИНДИКАТОР СОВМЕСТИМОСТИ -->
        <div class="compatibility-display" style="display: grid; grid-template-columns: 1fr auto 1fr; gap: 20px; align-items: center; margin: 30px 0; padding: 24px; background: rgba(184,148,46,0.08); border-radius: 16px;">
          <!-- Человек 1 -->
          <div style="text-align: center;">
            <h4 style="margin: 0 0 12px 0; font-size: 1.1rem; color: var(--blue);">${person1.name}</h4>
            <div style="font-size: 3rem; font-weight: bold; color: var(--gold-dark); margin: 16px 0; font-family: 'Cinzel', serif;">${person1.code}</div>
            <p style="color: #666; margin: 0; font-size: 0.9rem;">${person1.meaning}</p>
          </div>

          <!-- Результат совместимости -->
          <div style="text-align: center; padding: 0 24px;">
            <div style="font-size: 2.8rem; font-weight: bold; color: var(--gold-dark); margin: 0 0 12px 0; font-family: 'Cinzel', serif;">${percent}%</div>
            <div style="background: linear-gradient(90deg, #d4b85a 0%, #d4b85a ${percent}%, #e0e0e0 ${percent}%, #e0e0e0 100%); height: 10px; border-radius: 50px; margin: 12px 0; width: 120px; box-shadow: 0 2px 8px rgba(212,184,90,0.2);"></div>
            <p style="color: var(--blue); margin: 12px 0 0 0; font-weight: 700; font-size: 1.05rem;">${level}</p>
            <p style="color: #666; font-size: 0.8rem; margin-top: 8px;">совместимость</p>
          </div>

          <!-- Человек 2 -->
          <div style="text-align: center;">
            <h4 style="margin: 0 0 12px 0; font-size: 1.1rem; color: var(--blue);">${person2.name}</h4>
            <div style="font-size: 3rem; font-weight: bold; color: var(--gold-dark); margin: 16px 0; font-family: 'Cinzel', serif;">${person2.code}</div>
            <p style="color: #666; margin: 0; font-size: 0.9rem;">${person2.meaning}</p>
          </div>
        </div>

        <!-- 2. ТИП СОЮЗА -->
        ${unionType ? `
        <section class="interp-section" style="margin-top: 24px;">
          <h4>Тип союза</h4>
          <div style="background: linear-gradient(135deg, rgba(232,240,248,0.5), rgba(240,239,248,0.3)); padding: 16px; border-radius: 12px; border-left: 4px solid var(--gold);">
            <p style="margin: 0 0 8px 0; font-weight: 600; color: var(--blue); font-size: 1.05rem;">${unionType.name}</p>
            <p style="margin: 0; color: #666; line-height: 1.6;">${unionType.desc}</p>
          </div>
        </section>
        ` : ''}

        <!-- 3. ЭНЕРГЕТИЧЕСКИЙ БАЛАНС -->
        ${energyBalance ? `
        <section class="interp-section" style="margin-top: 24px;">
          <h4>Энергетический баланс</h4>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div style="background: #f8f4ec; padding: 16px; border-radius: 12px;">
              <p style="margin: 0 0 8px 0; font-weight: 600; color: var(--blue); font-size: 0.95rem;">${person1.name}</p>
              <p style="margin: 0; color: #666; font-size: 0.9rem;">${energyBalance.person1Role}</p>
            </div>
            <div style="background: #f8f4ec; padding: 16px; border-radius: 12px;">
              <p style="margin: 0 0 8px 0; font-weight: 600; color: var(--blue); font-size: 0.95rem;">${person2.name}</p>
              <p style="margin: 0; color: #666; font-size: 0.9rem;">${energyBalance.person2Role}</p>
            </div>
          </div>
          <p style="margin-top: 12px; color: #666; font-size: 0.9rem; font-style: italic;">${energyBalance.description}</p>
        </section>
        ` : ''}

        <!-- 4. БЛАГОПРИЯТНЫЕ ПЕРИОДЫ -->
        ${favorableMonths && favorableMonths.length > 0 ? `
        <section class="interp-section" style="margin-top: 24px;">
          <h4>Благоприятные месяцы</h4>
          <div style="display: flex; gap: 12px; flex-wrap: wrap;">
            ${favorableMonths.map(month => `<div style="padding: 8px 16px; background: var(--blue); color: white; border-radius: 20px; font-size: 0.9rem; font-weight: 500;">${month}</div>`).join('')}
          </div>
          <p style="margin-top: 12px; color: #666; font-size: 0.85rem;">В эти месяцы рекомендуется активная работа над отношениями</p>
        </section>
        ` : ''}

        <!-- 5. ФАЗЫ ОТНОШЕНИЙ -->
        ${phases ? `
        <section class="interp-section" style="margin-top: 24px;">
          <h4>Фазы отношений</h4>
          <div style="background: rgba(232,240,248,0.5); padding: 16px; border-radius: 12px;">
            <p style="margin: 0 0 12px 0;"><strong>Текущая фаза:</strong> <span style="color: var(--gold-dark); font-weight: 600;">${phases.current}</span></p>
            <p style="margin: 0; color: #666; font-size: 0.9rem;">Отношения проходят циклические фазы развития. Понимание текущей фазы помогает лучше ориентироваться в событиях.</p>
          </div>
        </section>
        ` : ''}

        <!-- 6. КАРМИЧЕСКИЕ УРОКИ -->
        ${lessons ? `
        <section class="interp-section" style="margin-top: 24px;">
          <h4>Кармические уроки</h4>
          <div style="display: grid; gap: 12px;">
            <div style="background: #f0f0f0; padding: 14px; border-radius: 10px; border-left: 3px solid var(--gold);">
              <p style="margin: 0 0 6px 0; font-weight: 600; color: var(--text); font-size: 0.9rem;">Для ${person1.name}:</p>
              <p style="margin: 0; color: #666; font-size: 0.88rem;">${lessons.person1}</p>
            </div>
            <div style="background: #f0f0f0; padding: 14px; border-radius: 10px; border-left: 3px solid var(--gold);">
              <p style="margin: 0 0 6px 0; font-weight: 600; color: var(--text); font-size: 0.9rem;">Для ${person2.name}:</p>
              <p style="margin: 0; color: #666; font-size: 0.88rem;">${lessons.person2}</p>
            </div>
            <div style="background: rgba(184,148,46,0.08); padding: 14px; border-radius: 10px; border-left: 3px solid var(--gold);">
              <p style="margin: 0 0 6px 0; font-weight: 600; color: var(--blue); font-size: 0.9rem;">Общий кармический урок:</p>
              <p style="margin: 0; color: #666; font-size: 0.88rem;">${lessons.union}</p>
            </div>
          </div>
        </section>
        ` : ''}

        <!-- 7. ОСНОВНОЙ АНАЛИЗ -->
        <section class="interp-section" style="margin-top: 24px;">
          <h4>Анализ совместимости</h4>
          <p>${description}</p>
        </section>

        <!-- 8. КНОПКА AI АНАЛИЗА -->
        <section class="interp-section ai-button-section" style="margin-top: 24px;">
          <button class="btn btn-ai" data-number="${result.calculation.person1Code}" data-type="${result.method}">
            Получить AI-анализ с рекомендациями
          </button>
          <p style="font-size: 0.9rem; color: var(--muted); margin-top: 12px; text-align: center;">
            ChatGPT даст практические советы по гармонизации отношений
          </p>
        </section>

        <!-- 9. РАСЧЁТНЫЙ ШАГ ЗА ШАГОМ -->
        <div class="calculation-trace">
          <details>
            <summary>Как мы считали</summary>
            <ol class="trace-steps">
              ${result.trace.map((step) => `<li>${step}</li>`).join('')}
            </ol>
          </details>
        </div>
      </div>
    `;

    container.innerHTML = html;
    attachAIButtonHandlers(container);
  };

  /**
   * Render local interpretation with AI button
   */
  const renderLocalInterpretation = (container, result) => {

    // Handle personal matrix results separately
    if (result.method === 'personalMatrix') {
      renderPersonalMatrixResult(container, result);
      return;
    }

    // Handle compatibility results separately
    if (result.method === 'compatibility') {
      renderCompatibilityResult(container, result);
      return;
    }

    // Handle word code analysis separately
    if (result.method === 'wordCode') {
      renderWordCodeResult(container, result);
      return;
    }


    const num = result.output.secondary;
    const interp = INTERPRETATIONS_DB[num] || {};

    const html = `
      <div class="result-panel">
        <div class="result-header">
          <h3>Ваш код: ${result.output.primary}${result.output.secondary !== result.output.primary ? ` → ${result.output.secondary}` : ''}</h3>
        </div>

        <!-- ОСНОВНОЙ АНАЛИЗ -->
        <div class="interpretation-sections">
          <section class="interp-section">
            <h4>Значение</h4>
            <p class="meaning-highlight">${result.output.meaning}</p>
            <p>${interp.description || 'Это число содержит глубокую энергию и множество граней для исследования.'}</p>
          </section>

          ${interp.psychology ? `
            <section class="interp-section">
              <h4>Психологический портрет</h4>
              <div class="two-columns">
                <div>
                  <strong>Сильные стороны:</strong>
                  <ul>
                    ${(interp.psychology.strengths || []).map(s => `<li>${s}</li>`).join('')}
                  </ul>
                </div>
                <div>
                  <strong>Развитие:</strong>
                  <ul>
                    ${(interp.psychology.challenges || []).map(c => `<li>${c}</li>`).join('')}
                  </ul>
                </div>
              </div>
            </section>
          ` : ''}

          ${interp.lifeLesson ? `
            <section class="interp-section">
              <h4>Жизненный урок</h4>
              <p><em>"${interp.lifeLesson}"</em></p>
            </section>
          ` : ''}

          ${interp.career ? `
            <section class="interp-section">
              <h4>Карьера и вызов</h4>
              <ul>
                ${interp.career.map(c => `<li>${c}</li>`).join('')}
              </ul>
            </section>
          ` : ''}

          ${interp.relationships ? `
            <section class="interp-section">
              <h4>В отношениях</h4>
              <p>${interp.relationships}</p>
            </section>
          ` : ''}

          <!-- РАСШИРЕННЫЙ АНАЛИЗ -->
          <section class="interp-section ai-button-section">
            <button class="btn btn-ai" data-number="${num}" data-type="${result.method}">
              Получить расширенный анализ
            </button>
            <p style="font-size: 0.9rem; color: var(--muted); margin-top: 12px; text-align: center;">
              Более подробный анализ с практическими рекомендациями
            </p>
          </section>
        </div>

        <!-- РАСЧЁТНЫЙ ШАГ ЗА ШАГОМ -->
        <div class="calculation-trace">
          <details>
            <summary>Как мы считали</summary>
            <ol class="trace-steps">
              ${result.trace.map((step) => `<li>${step}</li>`).join('')}
            </ol>
          </details>
        </div>
      </div>
    `;

    container.innerHTML = html;
    attachAIButtonHandlers(container);
  };

  /**
   * Database of interpretations (loaded from JSON)
   */
  let INTERPRETATIONS_DB = {};

  /**
   * Load interpretations from JSON
   */
  const loadInterpretations = async () => {
    try {
      const response = await fetch('/assets/data/numerology-system.json');
      const data = await response.json();
      INTERPRETATIONS_DB = data.numberInterpretations.data;
    } catch (error) {
      console.error('❌ Error loading interpretations:', error);
    }
  };

  /**
   * Attach AI button handlers
   */
  const attachAIButtonHandlers = (container) => {
    const buttons = container.querySelectorAll('.btn-ai');

    buttons.forEach((button, index) => {
      button.addEventListener('click', () => {
        const number = button.dataset.number;
        const type = button.dataset.type;
        requestAIAnalysis(number, type);
      });
    });
  };

  /**
   * Request AI analysis
   */
  const requestAIAnalysis = async (number, calculatorType) => {

    const button = document.querySelector(`[data-number="${number}"]`);
    if (!button) {
      console.error('Button not found for number:', number);
      return;
    }

    cancelAnalysis();
    const controller = new AbortController();
    analysisRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 30000);
    const originalText = button.textContent;

    try {
      button.disabled = true;
      button.textContent = '⏳ Генерирую анализ... (5-10 сек)';
      button.style.opacity = '0.6';

      const apiUrl = '/api/ai-interpretation';

      // Build request payload
      const payload = {
        number: parseInt(number),
        calculatorType: calculatorType || 'birthDate'
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'tsiframir-calculator'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });


      if (!response.ok) {
        throw new Error(`API returned status ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      if (analysisRequest !== controller || !button.isConnected) return;

      if (!result.success) {
        console.warn('API returned success=false');
        if (result.fallback) {
          showMessage('ℹ️ ' + (result.message || 'AI анализ недоступен. Используем локальный анализ.'), 'info');
        } else {
          showMessage('❌ ' + (result.message || 'Ошибка при генерации анализа'), 'error');
        }
        return;
      }

      // Показать AI анализ
      displayAIAnalysis(result.analysis, result.cached);
      button.style.display = 'none';

    } catch (error) {
      if (analysisRequest !== controller || !button.isConnected) return;
      console.error('❌ Error requesting AI analysis:', error);
      console.error('Error type:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);

      // More specific error messages
      if (error.name === 'AbortError') {
        showMessage('❌ Ошибка: Истекло время ожидания (30 сек). Сервер медленно отвечает. Попробуйте позже.', 'error');
      } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
        showMessage('❌ Ошибка: fetch не работает. Проверьте сетевое соединение.', 'error');
      } else if (error.name === 'SyntaxError') {
        showMessage('❌ Ошибка: Неверный ответ от сервера. Попробуйте позже.', 'error');
      } else {
        showMessage('❌ Ошибка: ' + error.message, 'error');
      }

    } finally {
      clearTimeout(timeout);
      if (analysisRequest === controller) analysisRequest = null;
      button.disabled = false;
      button.textContent = originalText;
      button.style.opacity = '1';
    }
  };

  /**
   * Display AI analysis result
   */
  const displayAIAnalysis = (analysis, cached = false) => {
    const resultArea = document.querySelector('.result-area');
    const aiSection = document.createElement('div');
    aiSection.className = 'ai-analysis-section';

    // Текст внешней модели недоверенный: сначала экранируем HTML, затем
    // поддерживаем только ограниченную markdown-разметку заголовков и bold.
    const escapeHTML = (value) => String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
    const lines = String(analysis?.text || '').split('\n').map(escapeHTML);
    let htmlParts = [];
    let inList = false;

    for (let line of lines) {
      if (line.startsWith('### ')) {
        if (inList) { htmlParts.push('</ul>'); inList = false; }
        htmlParts.push(`<h4 style="margin-top: 16px; margin-bottom: 8px; color: var(--blue); font-weight: 600;">${line.slice(4)}</h4>`);
      } else if (line.startsWith('## ')) {
        if (inList) { htmlParts.push('</ul>'); inList = false; }
        htmlParts.push(`<h3 style="margin-top: 20px; margin-bottom: 10px; color: var(--primary-dark); font-size: 1.1rem; font-weight: 700;">${line.slice(3)}</h3>`);
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        if (!inList) { htmlParts.push('<ul style="margin: 10px 0; padding-left: 24px;">'); inList = true; }
        let item = line.slice(2).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        htmlParts.push(`<li style="margin-bottom: 6px;">${item}</li>`);
      } else if (line.trim() === '') {
        if (inList) { htmlParts.push('</ul>'); inList = false; }
      } else if (line.trim()) {
        if (inList) { htmlParts.push('</ul>'); inList = false; }
        let content = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        htmlParts.push(`<p style="margin: 10px 0; line-height: 1.6; color: #555;">${content}</p>`);
      }
    }
    if (inList) htmlParts.push('</ul>');

    let htmlContent = htmlParts.join('');

    aiSection.innerHTML = `
      <div class="ai-analysis-header">
        <h3>Расширенный анализ</h3>
        <p style="font-size: 0.85rem; color: var(--muted); margin: 4px 0 0 0;">На основе нумерологических принципов</p>
      </div>
      <div class="ai-analysis-content">
        ${htmlContent}
      </div>
      <div class="ai-cta-block" style="margin-top: 24px; padding: 20px; background: rgba(184,148,46,0.08); border-radius: 8px; text-align: center;">
        <p style="margin: 0 0 12px 0; font-weight: 600; color: var(--primary-dark);">Хотите узнать больше о вашем числовом коде?</p>
        <a href="/forums/" class="btn-ai-cta" style="display: inline-block; padding: 12px 28px; background: var(--primary-gold); color: white; border-radius: 6px; text-decoration: none; font-weight: 600; transition: all 0.3s;">Узнать о новом форуме →</a>
      </div>
      <div class="ai-analysis-footer">
        <small>${new Date().toLocaleString('ru-RU')}</small>
      </div>
    `;

    resultArea.appendChild(aiSection);
    aiSection.scrollIntoView({ block: 'start' });
  };

  /**
   * Show message to user
   */
  const showMessage = (message, type = 'info') => {
    const resultArea = document.querySelector('.result-area');
    const msgDiv = document.createElement('div');
    msgDiv.className = `message message-${type}`;
    msgDiv.textContent = message;
    resultArea.appendChild(msgDiv);

    setTimeout(() => msgDiv.remove(), 4000);
  };

  /**
   * Render result panel (handles different calculator types)
   */
  const renderResult = (container, result) => {
    cancelAnalysis();
    const { output, trace, method } = result;

    // Render local interpretation with AI button
    renderLocalInterpretation(container, result);
    return;

    let resultHTML = '<div class="result-panel">';

    // Handle different calculator types
    if (method === 'compatibility') {
      const { person1, person2, compatibility } = output;
      resultHTML += `
        <div class="result-header">
          <h3>Совместимость</h3>
        </div>

        <div class="compatibility-display">
          <div class="person-code">
            <div class="person-name">${person1.name}</div>
            <div class="person-code-value">${person1.code}</div>
            <div class="person-meaning">${person1.meaning}</div>
          </div>

          <div class="compatibility-meter">
            <div class="compatibility-bar">
              <div class="compatibility-fill" style="width: ${compatibility.percent}%"></div>
            </div>
            <div class="compatibility-percent">${compatibility.percent}%</div>
            <div class="compatibility-level">${compatibility.level}</div>
          </div>

          <div class="person-code">
            <div class="person-name">${person2.name}</div>
            <div class="person-code-value">${person2.code}</div>
            <div class="person-meaning">${person2.meaning}</div>
          </div>
        </div>

        <div class="compatibility-description">
          <p>${compatibility.description}</p>
        </div>
      `;
    } else if (method === 'lifeCycles') {
      const { totalLives, lifeDescription, dominantNumbers } = output;
      resultHTML += `
        <div class="result-header">
          <h3>Прожитые жизни</h3>
        </div>

        <div class="code-display">
          <div class="code-primary">${totalLives}</div>
        </div>

        <div class="interpretation">
          <h4>Описание</h4>
          <p class="meaning-text">${lifeDescription}</p>
        </div>

        ${dominantNumbers.length > 0 ? `
          <div class="dominant-numbers">
            <h4>Доминирующие числа:</h4>
            <div class="numbers-grid">
              ${dominantNumbers.map((num) => `
                <div class="number-card">
                  <div class="number-code">${num.number}</div>
                  <div class="number-freq">×${num.frequency}</div>
                  <div class="number-meaning">${num.meaning}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `;
    } else if (method === 'passportAnalysis') {
      const { primary, secondary, meaning, seriesAnalysis, numberAnalysis } = output;
      resultHTML += `
        <div class="result-header">
          <h3>Анализ паспорта</h3>
        </div>

        <div class="code-display">
          <div class="code-primary">${primary}</div>
          ${secondary !== primary ? `
            <div class="code-reduction">
              →
              <span class="code-reduction-result">${secondary}</span>
            </div>
          ` : ''}
        </div>

        <div class="interpretation">
          <h4>Значение</h4>
          <p class="meaning-text">${meaning}</p>
        </div>

        <div class="passport-analysis">
          <div class="analysis-item">${seriesAnalysis}</div>
          <div class="analysis-item">${numberAnalysis}</div>
        </div>
      `;
    } else {
      // Default (birth date, full name, word code)
      const { primary, secondary, meaning } = output;
      resultHTML += `
        <div class="result-header">
          <h3>Ваш код</h3>
        </div>

        <div class="code-display">
          <div class="code-primary">${primary}</div>
          ${secondary !== primary ? `
            <div class="code-reduction">
              →
              <span class="code-reduction-result">${secondary}</span>
            </div>
          ` : ''}
        </div>

        <div class="interpretation">
          <h4>Значение</h4>
          <p class="meaning-text">${meaning}</p>
        </div>
      `;
    }

    // Add trace for all
    resultHTML += `
      <div class="calculation-trace">
        <details>
          <summary>Как мы считали</summary>
          <ol class="trace-steps">
            ${trace.map((step) => `<li>${step}</li>`).join('')}
          </ol>
        </details>
      </div>
    </div>
    `;

    container.innerHTML = resultHTML;
  };

  /**
   * Render empty state
   */
  const renderEmpty = (container) => {
    cancelAnalysis();
    container.innerHTML = `
      <div class="result-empty">
        <div class="result-empty-icon"></div>
        <p>Заполните форму и нажмите "Рассчитать" чтобы увидеть результат</p>
      </div>
    `;
  };

  /**
   * Show error message
   */
  const showError = (message) => {
    cancelAnalysis();
    const resultArea = document.querySelector('.result-area');
    resultArea.innerHTML = `
      <div class="result-panel" style="border-color: #f44336; background: rgba(244, 67, 54, 0.05);">
        <p style="color: #f44336; text-align: center; font-weight: 600; margin: 0;">
          ⚠️ ${message}
        </p>
      </div>
    `;
  };

  /**
   * Initialize the entire calculator system
   */
  const init = () => {
    // Find container
    const container = document.querySelector('.center-of-codes');
    if (!container) {
      console.warn('Calculator container not found');
      return;
    }

    // Load interpretations from JSON
    loadInterpretations();

    // Find or create elements
    const selectorContainer = container.querySelector('.module-selector') ||
                            (() => {
                              const el = document.createElement('div');
                              el.className = 'module-selector';
                              container.insertBefore(el, container.querySelector('.calculator-form'));
                              return el;
                            })();

    const formContainer = container.querySelector('.calculator-form') ||
                         (() => {
                           const el = document.createElement('div');
                           el.className = 'calculator-form';
                           container.appendChild(el);
                           return el;
                         })();

    const resultArea = container.querySelector('.result-area') ||
                      (() => {
                        const el = document.createElement('div');
                        el.className = 'result-area';
                        container.appendChild(el);
                        return el;
                      })();

    // Render selector
    renderModuleSelector(selectorContainer);

    // Render initial form
    renderForm(formContainer, currentCalculatorId);

    // Render empty result area
    renderEmpty(resultArea);

    formContainer.addEventListener('keydown', (event) => {
      if (!event.isComposing && event.key === 'Enter' && event.target.matches('input')) {
        event.preventDefault();
        formContainer.querySelector('.btn-primary').click();
      }
    });

    // Add input event listeners for error clearing
    formContainer.addEventListener('input', (e) => {
      if (e.target.classList.contains('form-input')) {
        invalidateResult();
        clearFieldError(e.target.name);
        if (['month', 'year'].includes(e.target.name) && formContainer.querySelector('[data-calendar-error]')) {
          const values = ['day', 'month', 'year'].map(key => Number(formContainer.querySelector('input[name="' + key + '"]').value));
          if (CalculatorValidation.validateDate(...values).valid) clearFieldError('day');
        }
      }
    });

    return { container, selectorContainer, formContainer, resultArea };
  };

  /**
   * Public API
   */
  return {
    init,
    renderModuleSelector,
    renderForm,
    renderResult,
    renderEmpty,
    switchCalculator,
    showError,
    getLastResult: () => lastResult,
    getCurrentCalculatorId: () => currentCalculatorId
  };
})();
