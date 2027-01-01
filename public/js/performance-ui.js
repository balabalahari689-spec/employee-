(function (global) {
  function openGoalModal({ employees, goal = null, onSaved }) {
    const isEdit = Boolean(goal);
    const empOptions = employees
      .map((e) => `<option value="${e.id}" ${goal?.employeeId === e.id ? 'selected' : ''}>${UI.esc(e.fullName)} (${UI.esc(e.employeeCode)})</option>`)
      .join('');

    const modal = UI.openModal({
      title: isEdit ? 'Update Goal' : 'Assign New Goal',
      bodyHtml: `
        <form id="goal-form">
          ${!isEdit ? `
            <div class="form-group">
              <label>Employee</label>
              <select name="employeeId" class="form-control" required>${empOptions}</select>
            </div>
          ` : ''}
          <div class="form-group">
            <label>Goal Title</label>
            <input name="title" class="form-control" required minlength="3" value="${UI.esc(goal?.title || '')}" placeholder="e.g., Ship v2 REST API" />
          </div>
          <div class="form-group">
            <label>Description</label>
            <textarea name="description" class="form-control" placeholder="Measurable deliverables and success criteria">${UI.esc(goal?.description || '')}</textarea>
          </div>
          <div class="form-grid-3">
            <div class="form-group">
              <label>Category</label>
              <select name="category" class="form-control">
                ${['delivery', 'quality', 'learning', 'leadership', 'collaboration', 'innovation']
                  .map((c) => `<option value="${c}" ${goal?.category === c ? 'selected' : ''}>${c}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Priority</label>
              <select name="priority" class="form-control">
                ${['low', 'medium', 'high', 'critical']
                  .map((p) => `<option value="${p}" ${goal?.priority === p ? 'selected' : ''}>${p}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Period</label>
              <input name="period" class="form-control" required value="${UI.esc(goal?.period || UI.currentQuarter())}" />
            </div>
          </div>
          <div class="form-grid-3">
            <div class="form-group">
              <label>Target Value</label>
              <input type="number" step="any" min="1" name="targetValue" class="form-control" required value="${goal?.targetValue ?? 100}" />
            </div>
            <div class="form-group">
              <label>Current Value</label>
              <input type="number" step="any" min="0" name="currentValue" class="form-control" required value="${goal?.currentValue ?? 0}" />
            </div>
            <div class="form-group">
              <label>Due Date</label>
              <input type="date" name="dueDate" class="form-control" required value="${UI.esc(goal?.dueDate || UI.today())}" />
            </div>
          </div>
          ${isEdit ? `
            <div class="form-group">
              <label>Status</label>
              <select name="status" class="form-control">
                ${['not_started', 'in_progress', 'completed', 'overdue', 'cancelled']
                  .map((s) => `<option value="${s}" ${goal?.status === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`)
                  .join('')}
              </select>
            </div>
          ` : ''}
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="goal-form" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Assign Goal'}</button>
      `,
    });

    modal.querySelector('#goal-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.targetValue = Number(fd.targetValue);
      fd.currentValue = Number(fd.currentValue);
      if (fd.employeeId) fd.employeeId = Number(fd.employeeId);
      try {
        UI.showLoader();
        const res = isEdit
          ? await API.put(`/api/performance/goals/${goal._id}`, fd)
          : await API.post('/api/performance/goals', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  function openKpiModal({ employees, onSaved }) {
    const empOptions = employees
      .map((e) => `<option value="${e.id}">${UI.esc(e.fullName)} (${UI.esc(e.employeeCode)})</option>`)
      .join('');

    const modal = UI.openModal({
      title: 'Record KPI Measurement',
      bodyHtml: `
        <form id="kpi-form">
          <div class="form-group">
            <label>Employee</label>
            <select name="employeeId" class="form-control" required>${empOptions}</select>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label>Metric Name</label>
              <input name="metricName" class="form-control" required placeholder="e.g., Code Review Quality" />
            </div>
            <div class="form-group">
              <label>Category</label>
              <select name="category" class="form-control">
                ${['productivity', 'quality', 'efficiency', 'customer', 'learning', 'initiative']
                  .map((c) => `<option value="${c}">${c}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-grid-3">
            <div class="form-group">
              <label>Target Value</label>
              <input type="number" step="any" min="0.01" name="targetValue" class="form-control" required value="100" />
            </div>
            <div class="form-group">
              <label>Actual Value</label>
              <input type="number" step="any" min="0" name="actualValue" class="form-control" required value="85" />
            </div>
            <div class="form-group">
              <label>Unit</label>
              <input name="unit" class="form-control" value="%" />
            </div>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label>Period</label>
              <input name="period" class="form-control" required value="${UI.currentQuarter()}" />
            </div>
            <div class="form-group">
              <label>Recorded Date</label>
              <input type="date" name="recordedDate" class="form-control" required value="${UI.today()}" />
            </div>
          </div>
          <div class="form-group">
            <label>Notes</label>
            <textarea name="notes" class="form-control" placeholder="Context for this KPI measurement"></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="kpi-form" class="btn btn-primary">Save KPI</button>
      `,
    });

    modal.querySelector('#kpi-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.employeeId = Number(fd.employeeId);
      fd.targetValue = Number(fd.targetValue);
      fd.actualValue = Number(fd.actualValue);
      try {
        UI.showLoader();
        const res = await API.post('/api/performance/kpis', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  function openFeedbackModal({ employees, defaultType = 'manager', onSaved }) {
    const empOptions = employees
      .map((e) => `<option value="${e.id}">${UI.esc(e.fullName)} (${UI.esc(e.employeeCode)})</option>`)
      .join('');

    const modal = UI.openModal({
      title: 'Submit Performance Feedback',
      bodyHtml: `
        <form id="feedback-form">
          <div class="form-grid">
            <div class="form-group">
              <label>Employee</label>
              <select name="employeeId" class="form-control" required>${empOptions}</select>
            </div>
            <div class="form-group">
              <label>Feedback Type</label>
              <select name="feedbackType" class="form-control">
                ${['manager', 'peer', 'hr'].map((t) => `<option value="${t}" ${t === defaultType ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-grid-3">
            <div class="form-group">
              <label>Rating (1 - 5)</label>
              <input type="number" step="0.1" min="1" max="5" name="rating" class="form-control" required value="4" />
            </div>
            <div class="form-group">
              <label>Learning Score (0 - 100)</label>
              <input type="number" step="1" min="0" max="100" name="learningScore" class="form-control" placeholder="Optional" />
            </div>
            <div class="form-group">
              <label>Period</label>
              <input name="period" class="form-control" required value="${UI.currentQuarter()}" />
            </div>
          </div>
          <div class="form-group">
            <label>Comments</label>
            <textarea name="comments" class="form-control" required minlength="5" placeholder="Detailed feedback remarks..."></textarea>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label>Strengths</label>
              <input name="strengths" class="form-control" placeholder="Key strengths observed" />
            </div>
            <div class="form-group">
              <label>Areas to Improve</label>
              <input name="improvements" class="form-control" placeholder="Growth opportunities" />
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="feedback-form" class="btn btn-primary">Submit Feedback</button>
      `,
    });

    modal.querySelector('#feedback-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.employeeId = Number(fd.employeeId);
      fd.rating = Number(fd.rating);
      if (fd.learningScore === '') delete fd.learningScore;
      else fd.learningScore = Number(fd.learningScore);
      try {
        UI.showLoader();
        const res = await API.post('/api/performance/feedback', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  function openReviewModal({ employees, onSaved }) {
    const empOptions = employees
      .map((e) => `<option value="${e.id}">${UI.esc(e.fullName)} (${UI.esc(e.employeeCode)})</option>`)
      .join('');

    const modal = UI.openModal({
      title: 'Calculate & Save Performance Review',
      size: 'lg',
      bodyHtml: `
        <div class="alert alert-info" style="font-size:12.5px;">
          <strong>Auto-Calculation Formula:</strong>
          (Goals × 35%) + (KPIs × 25%) + (SQLite Attendance × 15%) + (Feedback × 15%) + (Learning × 10%)
        </div>
        <form id="review-form">
          <div class="form-grid-3">
            <div class="form-group">
              <label>Employee</label>
              <select name="employeeId" id="rv-emp" class="form-control" required>${empOptions}</select>
            </div>
            <div class="form-group">
              <label>Review Period</label>
              <input name="period" id="rv-period" class="form-control" required value="${UI.currentQuarter()}" />
            </div>
            <div class="form-group">
              <label>Learning Override (0-100)</label>
              <input type="number" step="0.1" min="0" max="100" name="learningOverride" id="rv-learn" class="form-control" placeholder="Auto if empty" />
            </div>
          </div>
          <button type="button" id="rv-preview-btn" class="btn btn-secondary btn-sm" style="margin-bottom:14px;">Preview Auto-Calculated Score</button>
          <div id="rv-preview-box"></div>
          <div class="form-group" style="margin-top:14px;">
            <label>Review Remarks</label>
            <textarea name="remarks" class="form-control" placeholder="Summary of quarterly achievements and next steps..."></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="review-form" class="btn btn-primary">Calculate &amp; Save to MongoDB</button>
      `,
    });

    modal.querySelector('#rv-preview-btn').addEventListener('click', async () => {
      const box = modal.querySelector('#rv-preview-box');
      const empId = modal.querySelector('#rv-emp').value;
      const period = modal.querySelector('#rv-period').value.trim();
      const learn = modal.querySelector('#rv-learn').value;
      try {
        UI.showLoader();
        const res = await API.get('/api/performance/reviews/preview', {
          employeeId: empId,
          period,
          learningOverride: learn !== '' ? learn : undefined,
        });
        const d = res.data;
        box.innerHTML = `
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
              <div><strong>${UI.esc(d.employeeName)}</strong> &bull; ${UI.esc(d.period)}</div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span style="font-size:22px;font-weight:700;color:#1d4ed8;">${d.finalScore}</span>
                ${UI.statusBadge(d.rating)}
              </div>
            </div>
            <div class="score-breakdown">
              <div class="score-pill"><strong>${d.scores.goals}</strong><span>Goals (35%)</span></div>
              <div class="score-pill"><strong>${d.scores.kpis}</strong><span>KPIs (25%)</span></div>
              <div class="score-pill"><strong>${d.scores.attendance}</strong><span>Attendance (15%)</span></div>
              <div class="score-pill"><strong>${d.scores.feedback}</strong><span>Feedback (15%)</span></div>
              <div class="score-pill"><strong>${d.scores.learning}</strong><span>Learning (10%)</span></div>
            </div>
            <div style="font-size:11.5px;color:#64748b;margin-top:10px;">
              Sources: ${d.metricsSnapshot.goalsCount} goal(s), ${d.metricsSnapshot.kpisCount} KPI(s),
              ${d.metricsSnapshot.feedbackCount} feedback note(s),
              ${d.metricsSnapshot.attendancePresentDays}/${d.metricsSnapshot.attendanceTotalDays} SQLite attended days.
            </div>
          </div>
        `;
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });

    modal.querySelector('#review-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.employeeId = Number(fd.employeeId);
      if (fd.learningOverride === '') delete fd.learningOverride;
      else fd.learningOverride = Number(fd.learningOverride);
      try {
        UI.showLoader();
        const res = await API.post('/api/performance/reviews/calculate', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  function renderGoalsTable(goals, { canManage = false, onEdit = null, onDelete = null } = {}) {
    if (!goals.length) {
      return '<div class="empty-state"><strong>No goals found</strong>Assign goals to track employee objectives.</div>';
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Goal</th>
              <th>Category</th>
              <th>Progress</th>
              <th>Due Date</th>
              <th>Status</th>
              ${canManage ? '<th>Actions</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${goals
              .map(
                (g) => `
              <tr>
                <td><strong>${UI.esc(g.employeeName)}</strong><div style="font-size:11.5px;color:#64748b;">${UI.esc(g.period)}</div></td>
                <td><strong>${UI.esc(g.title)}</strong><div style="font-size:12px;color:#64748b;">${g.currentValue} / ${g.targetValue} ${UI.esc(g.unit)}</div></td>
                <td>${UI.statusBadge(g.category)}</td>
                <td style="min-width:140px;">${UI.progressBar(g.progressPercent)}</td>
                <td>${UI.formatDate(g.dueDate)}</td>
                <td>${UI.statusBadge(g.status)}</td>
                ${canManage ? `
                  <td class="actions-cell">
                    <button class="btn btn-secondary btn-sm" data-edit-goal="${UI.esc(g._id)}">Edit</button>
                    ${onDelete ? `<button class="btn btn-ghost-danger btn-sm" data-del-goal="${UI.esc(g._id)}">Delete</button>` : ''}
                  </td>` : ''}
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderKpisTable(kpis) {
    if (!kpis.length) {
      return '<div class="empty-state"><strong>No KPI records found</strong>Log KPI measurements to feed the performance engine.</div>';
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Metric</th>
              <th>Category</th>
              <th>Actual / Target</th>
              <th>Achievement</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${kpis
              .map(
                (k) => `
              <tr>
                <td><strong>${UI.esc(k.employeeName)}</strong><div style="font-size:11.5px;color:#64748b;">${UI.esc(k.period)}</div></td>
                <td><strong>${UI.esc(k.metricName)}</strong></td>
                <td>${UI.statusBadge(k.category)}</td>
                <td>${k.actualValue} / ${k.targetValue} ${UI.esc(k.unit)}</td>
                <td style="min-width:140px;">${UI.progressBar(k.achievementScore)}</td>
                <td>${UI.formatDate(k.recordedDate)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderFeedbackTable(items) {
    if (!items.length) {
      return '<div class="empty-state"><strong>No feedback entries yet</strong>Submit manager or peer feedback for your team.</div>';
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>From</th>
              <th>Type</th>
              <th>Rating</th>
              <th>Learning</th>
              <th>Comments</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (f) => `
              <tr>
                <td><strong>${UI.esc(f.employeeName)}</strong><div style="font-size:11.5px;color:#64748b;">${UI.esc(f.period)}</div></td>
                <td>${UI.esc(f.fromName)}</td>
                <td>${UI.statusBadge(f.feedbackType)}</td>
                <td><strong>${f.rating}</strong> / 5</td>
                <td>${f.learningScore !== null && f.learningScore !== undefined ? f.learningScore + '%' : '—'}</td>
                <td style="max-width:300px;">${UI.esc(f.comments)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderReviewsTable(reviews) {
    if (!reviews.length) {
      return '<div class="empty-state"><strong>No performance reviews yet</strong>Click "Calculate Review" to run the weighted formula.</div>';
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Period</th>
              <th>Goals (35%)</th>
              <th>KPIs (25%)</th>
              <th>Attend. (15%)</th>
              <th>Feedback (15%)</th>
              <th>Learn (10%)</th>
              <th>Final Score</th>
              <th>Rating</th>
            </tr>
          </thead>
          <tbody>
            ${reviews
              .map(
                (r) => `
              <tr>
                <td><strong>${UI.esc(r.employeeName)}</strong><div style="font-size:11.5px;color:#64748b;">${UI.esc(r.departmentName)}</div></td>
                <td>${UI.esc(r.period)}</td>
                <td>${r.scores?.goals ?? 0}</td>
                <td>${r.scores?.kpis ?? 0}</td>
                <td>${r.scores?.attendance ?? 0}</td>
                <td>${r.scores?.feedback ?? 0}</td>
                <td>${r.scores?.learning ?? 0}</td>
                <td><strong style="font-size:15px;color:#1d4ed8;">${r.finalScore}</strong></td>
                <td>${UI.statusBadge(r.rating)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  global.PerfUI = {
    openGoalModal,
    openKpiModal,
    openFeedbackModal,
    openReviewModal,
    renderGoalsTable,
    renderKpisTable,
    renderFeedbackTable,
    renderReviewsTable,
  };
})(window);
