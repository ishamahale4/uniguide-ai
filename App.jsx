import React, { useState, useMemo, useRef, useEffect } from 'react';
import { dataset } from './data';

function App() {
  const [formData, setFormData] = useState({
    cgpa: 8.0,
    ielts: 7.0,
    budget: 35000,
    country: 'All',
    course: 'All'
  });

  const [hasSearched, setHasSearched] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // New States
  const [sortBy, setSortBy] = useState('score');
  const [compareQueue, setCompareQueue] = useState([]);
  const [detailedUni, setDetailedUni] = useState(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [savedUnis, setSavedUnis] = useState(() => {
    const saved = localStorage.getItem('savedUnis');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('savedUnis', JSON.stringify(savedUnis));
  }, [savedUnis]);

  const toggleSave = (e, id) => {
    e.stopPropagation();
    setSavedUnis(prev => prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]);
  };

  const resultsRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'cgpa' || name === 'ielts' || name === 'budget' ? Number(value) : value
    }));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setIsAnalyzing(true);
    setHasSearched(false);
    setTimeout(() => {
      setIsAnalyzing(false);
      setHasSearched(true);
      // Smooth scroll
      if (resultsRef.current) {
        resultsRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }, 1500);
  };

  const allUniversities = useMemo(() => {
    const list = [];
    dataset.countries.forEach(countryData => {
      countryData.universities.forEach(uni => {
        list.push({
          ...uni,
          country: countryData.country,
          id: `${uni.name}-${countryData.country}`
        });
      });
    });
    return list;
  }, []);

  const uniqueCountries = ['All', ...new Set(allUniversities.map(u => u.country))];
  const uniqueCourses = ['All', ...new Set(allUniversities.map(u => u.course))];

  const results = useMemo(() => {
    if (!hasSearched) return [];

    let computedList = allUniversities.map(uni => {
      let cgpaScore = formData.cgpa >= uni.cgpa ? 40 : (formData.cgpa / uni.cgpa) * 40;
      let ieltsScore = formData.ielts >= uni.ielts ? 30 : (formData.ielts / uni.ielts) * 30;
      let budgetScore = formData.budget >= uni.fees ? 20 : (formData.budget / uni.fees) * 20;

      let courseScore = 0;
      if (formData.course === 'All' || formData.course === uni.course) {
        courseScore = 10;
      }

      let totalScore = Math.min(100, cgpaScore + ieltsScore + budgetScore + courseScore);
      
      let category = 'dream';
      if (totalScore >= 80) category = 'safe';
      else if (totalScore >= 60) category = 'moderate';

      return {
        ...uni,
        score: Math.round(totalScore),
        category,
        breakdown: {
          cgpa: Math.round(cgpaScore),
          ielts: Math.round(ieltsScore),
          budget: Math.round(budgetScore)
        }
      };
    });

    // Filtering & Sorting
    computedList.sort((a, b) => {
      // 1. Country Priority
      if (formData.country !== 'All') {
        if (a.country === formData.country && b.country !== formData.country) return -1;
        if (a.country !== formData.country && b.country === formData.country) return 1;
      }
      
      // 2. Secondary Sort Toggle
      if (sortBy === 'score') {
        return b.score - a.score;
      } else {
        return a.fees - b.fees; // Lowest tuition first
      }
    });

    return computedList;
  }, [formData, hasSearched, allUniversities, sortBy]);

  const bestChoiceUni = useMemo(() => {
    if (!hasSearched || results.length === 0) return null;
    const suitable = results.filter(u => u.score >= 60 && u.fees <= formData.budget);
    if (suitable.length > 0) {
      return suitable.sort((a, b) => b.score - a.score || a.fees - b.fees)[0];
    }
    return results[0];
  }, [results, hasSearched, formData.budget]);

  const localUnis = results.filter(u => formData.country !== 'All' && u.country === formData.country && u.id !== bestChoiceUni?.id).slice(0, 12);
  const globalUnis = results.filter(u => (formData.country === 'All' || u.country !== formData.country) && u.id !== bestChoiceUni?.id).slice(0, 16);

  const savedUnisList = useMemo(() => {
    if (!hasSearched) return [];
    return results.filter(u => savedUnis.includes(u.id));
  }, [results, savedUnis, hasSearched]);

  const handleToggleCompare = (e, uni) => {
    e.stopPropagation();
    setCompareQueue(prev => {
      const exists = prev.find(u => u.id === uni.id);
      if (exists) return prev.filter(u => u.id !== uni.id);
      if (prev.length >= 3) {
        alert("You can only compare up to 3 universities at once.");
        return prev;
      }
      return [...prev, uni];
    });
  };

  return (
    <div className="app-container">
      <header>
        <h1>UniGuide AI</h1>
        <p>Premium Decision-Support Engine for EXTC Students</p>
      </header>

      <main className="dashboard">
        {/* Left Panel */}
        <section className="glass-panel input-form-container">
          <h2>Your Profile</h2>
          <form onSubmit={handleSearch}>
            <div className="form-group">
              <label>Current CGPA (out of 10)</label>
              <input type="number" step="0.1" min="0" max="10" name="cgpa" value={formData.cgpa} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>IELTS Score</label>
              <input type="number" step="0.5" min="0" max="9" name="ielts" value={formData.ielts} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Total Budget (USD)</label>
              <input type="number" name="budget" value={formData.budget} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Priority Country</label>
              <select name="country" value={formData.country} onChange={handleChange}>
                {uniqueCountries.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Field of Interest</label>
              <select name="course" value={formData.course} onChange={handleChange}>
                {uniqueCourses.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <button type="submit" className="btn-primary" disabled={isAnalyzing}>
              {isAnalyzing ? 'Analyzing...' : 'Generate Insights'}
            </button>
          </form>

          {hasSearched && (
            <div className="glass-panel suggestions-panel">
              <h3>AI Tactical Guidance</h3>
              <ul>
                {formData.cgpa >= 8.5 && <li><strong>Strong Profile:</strong> You have a high probability for merit-based scholarships. Apply early.</li>}
                {formData.cgpa < 8.5 && formData.cgpa >= 7.0 && <li><strong>Balanced Profile:</strong> Limited scholarships available. Focus on strong SOPs to boost chances.</li>}
                {formData.cgpa < 7.0 && <li><strong>Academic Boost:</strong> Focus on academic projects or publications to offset lower CGPA.</li>}
                {formData.budget < 35000 && formData.country !== 'Germany' && <li><strong>Financial Strategy:</strong> Look into Germany or Canadian colleges for lower tuition fees.</li>}
                {formData.course.includes('VLSI') && <li><strong>Career Path:</strong> VLSI is highly demanded in USA/Germany. Ensure strong core electronics projects.</li>}
              </ul>
            </div>
          )}
        </section>

        {/* Right Panel */}
        <section className="results-container" ref={resultsRef}>
          {isAnalyzing ? (
            <div className="glass-panel loader-container">
              <div className="spinner"></div>
              <div className="loader-text">Quantifying compatibility matrix...</div>
            </div>
          ) : !hasSearched ? (
             <div className="glass-panel empty-state">
               <h3>Welcome to your Premium Dashboard</h3>
               <p>Enter your profile details to unlock deep insights and side-by-side college comparisons.</p>
             </div>
          ) : (
            <>
              {/* Toolbar */}
              <div className="results-toolbar">
                <div className="sort-control">
                  <label>Sort By:</label>
                  <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
                    <option value="score">Highest Compatibility</option>
                    <option value="fees">Lowest Tuition Fees</option>
                  </select>
                </div>
                <div className="compare-queue">
                  <span style={{fontSize: '0.9rem', color: 'var(--text-muted)'}}>
                    {compareQueue.length}/3 Selected
                  </span>
                  <button 
                    className="btn-action" 
                    disabled={compareQueue.length < 2}
                    onClick={() => setShowCompareModal(true)}
                  >
                    Compare Universities
                  </button>
                </div>
              </div>

              {/* Sections */}
              {[
                { title: '⭐ Saved Universities', items: savedUnisList },
                { title: '🏆 Recommended for You', items: bestChoiceUni ? [bestChoiceUni] : [], isBestChoice: true },
                ...(formData.country !== 'All' ? [{ title: `📍 Universities in ${formData.country} (High Priority)`, items: localUnis }] : []),
                { title: `🌍 Global Best Matches ${formData.country !== 'All' ? '(Other Countries)' : ''}`, items: globalUnis }
              ].map((group, i) => {
                if ((group.title === '⭐ Saved Universities' || group.title === '🏆 Recommended for You') && group.items.length === 0) return null;
                
                return (
                <div className="category-section" key={i}>
                  <div className="category-title">{group.title}</div>
                  {group.items.length > 0 ? (
                    <div className="cards-grid">
                      {group.items.map((uni, cardIdx) => (
                        <div key={uni.id} className={`glass-panel uni-card animate-stagger ${group.isBestChoice ? 'best-choice-card' : ''}`} style={{ animationDelay: `${cardIdx * 0.05}s` }} onClick={() => setDetailedUni(uni)}>
                          {group.isBestChoice && (
                            <div className="best-choice-badge">Best Choice</div>
                          )}
                          <div className="card-header-actions">
                            <div style={{display: 'flex', gap: '0.8rem', alignItems: 'center'}}>
                              <label className="compare-checkbox" onClick={e => e.stopPropagation()}>
                                <input 
                                  type="checkbox" 
                                  checked={!!compareQueue.find(u => u.id === uni.id)} 
                                  onChange={(e) => handleToggleCompare(e, uni)}
                                />
                                Select
                              </label>
                              <button className={`btn-save ${savedUnis.includes(uni.id) ? 'saved' : ''}`} onClick={(e) => toggleSave(e, uni.id)}>
                                {savedUnis.includes(uni.id) ? '★ Saved' : '☆ Save'}
                              </button>
                            </div>
                            <div className="score-container">
                              <div className="match-score" style={{ color: `var(--${uni.category === 'safe' ? 'safe' : uni.category === 'moderate' ? 'mod' : 'dream'}-color)` }}>{uni.score}%</div>
                              <div className="progress-bar-bg">
                                <div className="progress-bar-fill" style={{ width: `${uni.score}%`, background: `var(--${uni.category === 'safe' ? 'safe' : uni.category === 'moderate' ? 'mod' : 'dream'}-color)` }}></div>
                              </div>
                            </div>
                          </div>
                          <div className="uni-name">{uni.name}</div>
                          <div className="uni-country">{uni.country}</div>
                          <div className="uni-tier-badge" style={{
                            color: `var(--${uni.category === 'safe' ? 'safe' : uni.category === 'moderate' ? 'mod' : 'dream'}-color)`,
                            borderColor: `var(--${uni.category === 'safe' ? 'safe' : uni.category === 'moderate' ? 'mod' : 'dream'}-color)`
                          }}>
                            {uni.category === 'safe' ? 'Safe Admit' : uni.category === 'moderate' ? 'Moderate Reach' : 'Ambitious Target'}
                          </div>
                          
                          {group.isBestChoice && (
                            <div className="best-choice-desc">Best balance of score, cost, and admission probability</div>
                          )}

                          <div className="detailed-scores">
                            <div className="micro-stat">CGPA<span>{uni.breakdown.cgpa}/40</span></div>
                            <div className="micro-stat">IELTS<span>{uni.breakdown.ielts}/30</span></div>
                            <div className="micro-stat">Budget<span>{uni.breakdown.budget}/20</span></div>
                          </div>

                          <div className="uni-stats" style={{marginBottom: '1rem'}}>
                            <div className="stat"><span className="stat-label">Fees</span><span className="stat-value">${uni.fees.toLocaleString()}</span></div>
                            <div className="stat"><span className="stat-label">Min IELTS</span><span className="stat-value">{uni.ielts}</span></div>
                          </div>
                          <div className="uni-course">{uni.course}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="glass-panel" style={{padding: '2rem', textAlign: 'center', color: 'var(--text-muted)'}}>
                      No recommendations in this tier based on current criteria.
                    </div>
                  )}
                </div>
                );
              })}
            </>
          )}
        </section>
      </main>

      {/* Modals */}
      {detailedUni && <UniDetailsModal uni={detailedUni} formData={formData} onClose={() => setDetailedUni(null)} />}
      {showCompareModal && <CompareModal queue={compareQueue} onClose={() => setShowCompareModal(false)} />}
    </div>
  );
}

// Modal: University Details
function UniDetailsModal({ uni, formData, onClose }) {
  // Heuristics derivations
  let scholarshipChance = 'Low';
  if (formData.cgpa >= 8.5) scholarshipChance = 'High';
  else if (formData.cgpa >= 7.0) scholarshipChance = 'Limited';

  let ranking = 'Top 100 Global';
  if (uni.score >= 90) ranking = 'Top 10 Global';
  else if (uni.score >= 75) ranking = 'Top 50 Global';

  const admissionInsight = uni.score >= 80 ? "You have a strong chance. Maintain a solid SOP."
    : uni.score >= 60 ? "Moderate chance. Slight improvement in test scores or strong projects recommended."
    : "Highly ambitious target. Proceed with backup applications alongside this.";

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{uni.name}</h2>
            <p>{uni.country} • {uni.course}</p>
          </div>
          <button className="btn-close" onClick={onClose}>×</button>
        </div>
        
        <div className="modal-body">
          <div className="insight-text"><strong>Admission Insight:</strong> {admissionInsight}</div>

          <div className="grid-2">
            <div className="info-block">
              <h4>Compatibility Breakdown</h4>
              <div style={{display: 'flex', flexDirection: 'column', gap: '0.8rem'}}>
                <div>Overall Score: <strong style={{color: `var(--${uni.category === 'safe' ? 'safe' : uni.category === 'moderate' ? 'mod' : 'dream'}-color)`}}>{uni.score}%</strong></div>
                <div>CGPA Match: {uni.breakdown.cgpa}/40</div>
                <div>IELTS Match: {uni.breakdown.ielts}/30</div>
                <div>Budget Match: {uni.breakdown.budget}/20</div>
              </div>
            </div>

            <div className="info-block">
              <h4>Financial Details</h4>
              <div style={{display: 'flex', flexDirection: 'column', gap: '0.8rem'}}>
                <div>Annual Tuition: <strong>${uni.fees.toLocaleString()}</strong></div>
                <div>Est. Living Cost: <strong>${Math.floor(uni.fees * 0.4).toLocaleString()} / yr</strong></div>
                <div>Scholarship Prob: <strong>{scholarshipChance}</strong></div>
              </div>
            </div>

            <div className="info-block">
              <h4>Why This University?</h4>
              <ul style={{listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.9rem'}}>
                {formData.cgpa >= uni.cgpa ? <li style={{color: '#10B981'}}>✔ Exceeds CGPA baseline</li> : <li style={{color: '#F59E0B'}}>⚠ Slightly lags CGPA baseline</li>}
                {formData.budget >= uni.fees ? <li style={{color: '#10B981'}}>✔ Comfortable budget fit</li> : <li style={{color: '#F59E0B'}}>⚠ Stretches budget limit</li>}
                {uni.country === formData.country ? <li style={{color: '#10B981'}}>✔ Matches preferred geography</li> : null}
              </ul>
            </div>

            <div className="info-block">
              <h4>University Profile (Estimates)</h4>
              <div style={{display: 'flex', flexDirection: 'column', gap: '0.8rem', fontSize: '0.9rem', color: 'var(--text-muted)'}}>
                <div><strong>Ranking:</strong> Near {ranking}</div>
                <div><strong>Related Courses:</strong> VLSI, Embedded Systems, Signal Processing, Robotics</div>
                <div><strong>Research Strengths:</strong> AI acceleration, Telecommunications infrastructure</div>
                <div><strong>Alumni Outcomes:</strong> Strong placement in regional tech hubs (Intel, Broadcom, Siemens equivalents).</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Modal: Side-by-Side Comparison
function CompareModal({ queue, onClose }) {
  let finalMsg = '';
  let safest = null;
  let mostAffordable = null;
  let ranked = null;

  if (queue.length > 0) {
    safest = [...queue].sort((a,b) => b.score - a.score)[0];
    mostAffordable = [...queue].sort((a,b) => a.fees - b.fees)[0];
    ranked = [...queue].map(u => {
      let rankVal = u.score >= 90 ? 1 : u.score >= 75 ? 2 : 3;
      return { ...u, rankVal };
    }).sort((a,b) => a.rankVal - b.rankVal || b.score - a.score)[0];

    finalMsg = `${safest.name} is the safest choice`;
    if (ranked.id !== safest.id && mostAffordable.id !== safest.id) {
       finalMsg += `, while ${ranked.name} offers better ranking but higher risk, and ${mostAffordable.name} is the most affordable.`;
    } else if (ranked.id !== safest.id) {
       finalMsg += `, while ${ranked.name} offers better ranking but higher risk.`;
    } else if (mostAffordable.id !== safest.id) {
       finalMsg += `, but ${mostAffordable.name} is more affordable.`;
    } else {
       finalMsg += ` and stands out as the optimal choice overall.`;
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{maxWidth: '1000px'}} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Compare Universities</h2>
          <button className="btn-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body" style={{padding: '0'}}>
          <div className="compare-table-container">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Criteria</th>
                  {queue.map(u => <th key={u.id} style={{color: 'var(--text-main)', fontSize: '1rem'}}>{u.name}<br/><span style={{fontSize: '0.75rem', fontWeight:'normal', color: 'var(--text-muted)'}}>{u.country}</span></th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Match Score</td>
                  {queue.map(u => <td key={u.id} className="highlight-accent">{u.score}%</td>)}
                </tr>
                <tr>
                  <td>Admission Tier</td>
                  {queue.map(u => <td key={u.id}>{u.category === 'safe' ? 'High Chance' : u.category === 'moderate' ? 'Moderate' : 'Ambitious'}</td>)}
                </tr>
                <tr>
                  <td>Tuition Fees</td>
                  {queue.map(u => <td key={u.id}>${u.fees.toLocaleString()}</td>)}
                </tr>
                <tr>
                  <td>Min. Req CGPA / IELTS</td>
                  {queue.map(u => <td key={u.id}>{u.cgpa} / {u.ielts}</td>)}
                </tr>
                <tr>
                  <td>Course Area</td>
                  {queue.map(u => <td key={u.id}>{u.course}</td>)}
                </tr>
                <tr>
                  <td>Notable Strength</td>
                  {queue.map(u => <td key={u.id}>{u.score > 80 ? 'Safe Admit' : u.fees < 30000 ? 'Affordable' : 'Balanced Option'}</td>)}
                </tr>
              </tbody>
            </table>
          </div>

          {queue.length > 0 && (
            <div className="decision-insight" style={{marginTop: '2rem', padding: '1.5rem', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-light)'}}>
              <h3 style={{color: 'var(--primary-accent)', marginBottom: '1rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem', fontSize: '1.1rem'}}>Decision Insight</h3>
              <ul style={{listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.8rem', marginBottom: '1.5rem', color: 'var(--text-muted)'}}>
                <li><strong style={{color:'var(--text-main)'}}>Safest Option:</strong> {safest.name} ({safest.score}% Match)</li>
                <li><strong style={{color:'var(--text-main)'}}>Best-Ranked Option:</strong> {ranked.name} (Tier {ranked.rankVal})</li>
                <li><strong style={{color:'var(--text-main)'}}>Most Affordable:</strong> {mostAffordable.name} (${mostAffordable.fees.toLocaleString()})</li>
              </ul>
              <div className="insight-text" style={{margin: 0}}>
                <strong>Final Suggestion:</strong> {finalMsg}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
