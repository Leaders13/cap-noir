// ============================================================================
// CAP NOIR — ARMATEUR MONDIAL : Main App Controller (HQ + Rivals + 3D Bridge)
// ============================================================================
import './engine3d.js?v=25';

(() => {
  'use strict';

  const D = window.CAP_DATA;
  const Audio = window.CAP_AUDIO;
  const $ = (id) => document.getElementById(id);

  // =========================================================================
  // 1. STATE & INSTANCES
  // =========================================================================
  let company = D.loadCompany();
  let activeScreen = 'title'; // 'title' | 'hq' | 'sim' | 'showroom'
  let activeTab = company.fleet.length === 0 ? 'shipyard' : 'fleet';
  let activeWorkshopTab = 'auctions'; // 'auctions' | 'shop'
  let selectedPortId = company.homePortId || 'marseille';
  let selectedRegion = 'Tous';
  let pendingArrivalShipUid = null;
  let syncEngines = true;
  let activeSimMission = null; // { shipUid, contract, freePractice, tugFee }
  let uiRefreshAcc = 0;
  let auctionRefreshDelay = 0;
  let titleShowcaseIdx = 6; // Default hero flagship: Grand Ferry / Car-Ferry (EL DJAZAÏR II)
  let gameToastTimer = null;

  const REGIONS = ['Tous', 'Méditerranée', 'Europe', 'Amériques', 'Asie', 'Afrique', 'Moyen-Orient', 'Océanie'];

  function showGameToast(msg, tone = '') {
    const el = $('game-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = tone ? `show ${tone}` : 'show';
    clearTimeout(gameToastTimer);
    gameToastTimer = setTimeout(() => { el.classList.remove('show'); }, 3200);
  }

  function hasTerminal(portId) {
    return Array.isArray(company.ownedTerminals) && company.ownedTerminals.includes(portId);
  }

  function hasDrydock(portId) {
    return Array.isArray(company.ownedDrydocks) && company.ownedDrydocks.includes(portId);
  }

  function ensureInventoryAndAuctions() {
    if (!company.inventory || typeof company.inventory !== 'object') {
      company.inventory = { hull_kit: 1, engine_kit: 1, thruster_kit: 0, master_crate: 0 };
    }
    if (!Array.isArray(company.ownedTerminals)) company.ownedTerminals = [];
    if (!Array.isArray(company.ownedDrydocks)) company.ownedDrydocks = [];
    if (typeof company.dockIncomeTimer !== 'number') company.dockIncomeTimer = 0;
    if (!Array.isArray(company.auctions) || company.auctions.length === 0 || !company.auctions[0].kind) {
      company.auctions = D.generateAuctionLots(company, 4);
    }
  }
  ensureInventoryAndAuctions();

  function getDryDockCost(ship, sc) {
    const hMiss = Math.max(0, 100 - Math.round(ship.hull ?? 100));
    const eMiss = Math.max(0, 100 - Math.round(ship.engineHealth ?? 100));
    const tMiss = Math.max(0, 100 - Math.round(ship.thrusterHealth ?? 100));
    const totalMiss = hMiss + eMiss * 0.75 + tMiss * 0.65;
    if (totalMiss < 1.5) return 0;
    const base = Math.max(320, Math.round(totalMiss * (26 + (sc.capacityMult || 1) * 18 + (sc.price || 3000) * 0.00028) / 10) * 10);
    if (hasDrydock(ship.portId)) return Math.max(180, Math.round((base * 0.25) / 10) * 10);
    if (hasTerminal(ship.portId)) return Math.max(240, Math.round((base * 0.65) / 10) * 10);
    return base;
  }

  function applyPortableKitToShip(ship, itemId) {
    ensureInventoryAndAuctions();
    const qty = company.inventory[itemId] || 0;
    const item = D.getRepairItem(itemId);
    if (!ship || !item || qty <= 0) return false;
    const curH = Math.round(ship.hull ?? 100);
    const curE = Math.round(ship.engineHealth ?? 100);
    const curT = Math.round(ship.thrusterHealth ?? 100);
    let healed = false;
    if ((item.target === 'hull' || item.target === 'all') && curH < 100) {
      ship.hull = Math.min(100, curH + item.restore);
      healed = true;
    }
    if ((item.target === 'engine' || item.target === 'all') && curE < 100) {
      ship.engineHealth = Math.min(100, curE + item.restore);
      healed = true;
    }
    if ((item.target === 'thruster' || item.target === 'all') && curT < 100) {
      ship.thrusterHealth = Math.min(100, curT + item.restore);
      healed = true;
    }
    if (!healed) return false;
    company.inventory[itemId] = qty - 1;
    Audio.init();
    Audio.playBell();
    showGameToast(`${item.icon} ${item.label} appliqué sur ${ship.name}${ship.status === 'sailing' ? ' en pleine mer' : ''} !`, 'green');
    D.saveCompany(company);
    renderHQTop();
    renderDrawer();
    return true;
  }

  const worldMap = new window.CAP_WORLDMAP(
    $('world-map'),
    (portId) => {
      selectedPortId = portId;
      selectedRegion = 'Tous';
      ensurePortContracts(portId);
      if (activeTab === 'rivals') setTab('contracts');
      else renderDrawer();
    },
    (shipUid) => {
      const sh = company.fleet.find((s) => s.uid === shipUid);
      if (!sh) return;
      company.selectedShipUid = shipUid;
      if (sh.status === 'arrived') openArrivalModal(sh.uid);
      else {
        selectedPortId = sh.portId;
        setTab('fleet');
      }
    }
  );
  worldMap.selectedPortId = selectedPortId;
  worldMap.setLayer(company.mapLayer || 'satellite');

  const engine3d = new window.CAP_ENGINE($('gl'), {
    onDamage: () => {
      const fl = $('damage-flash');
      fl.style.opacity = '1';
      setTimeout(() => { fl.style.opacity = '0'; }, 240);
    },
    onRipamEvent: (ev) => {
      if (ev && ev.msg) showGameToast(ev.msg, ev.tone || 'blue');
    },
  });
  engine3d.stage = company.stage || 6;

  function ensurePortContracts(portId, forShip = null) {
    const existing = company.contractsByPort[portId] || [];
    const sc = forShip ? D.getShipClass(forShip.classId) : null;
    const hasEligible = !forShip || existing.some((c) => D.computeContractForShip(c, forShip).eligible);
    if (existing.length < 4 || !hasEligible) {
      company.contractsByPort[portId] = D.generateContractsForPort(
        portId,
        8,
        company.marketEvent,
        sc ? sc.cargos : null
      );
      return true;
    }
    return false;
  }
  if (company.economyVersion !== 25) {
    company.economyVersion = 25;
    company.contractsByPort = {};
    if (!company.candidates || company.candidates.length < 4) company.candidates = D.generateStaffCandidates(7);
    D.PORTS.forEach((p) => ensurePortContracts(p.id));
    D.saveCompany(company);
  } else {
    D.PORTS.forEach((p) => ensurePortContracts(p.id));
  }

  function fmtEuro(n) {
    const abs = Math.abs(n);
    if (abs >= 1000000) {
      return (n / 1000000).toFixed(2).replace('.', ',') + ' M €';
    }
    return Math.round(n).toLocaleString('fr-FR') + ' €';
  }

  function fmtDuration(sec) {
    const s = Math.max(1, Math.round(sec || 60));
    const m = Math.floor(s / 60);
    const r = s % 60;
    if (m <= 0) return `${r}s`;
    return r > 0 ? `${m}m ${String(r).padStart(2, '0')}s` : `${m}m`;
  }

  function applyLoanRepayment(netGain) {
    if (!company.loanDebt || company.loanDebt <= 0 || netGain <= 0) return { cashAdded: netGain, repaid: 0 };
    const repaid = Math.min(company.loanDebt, Math.round(netGain * 0.20));
    company.loanDebt = Math.max(0, company.loanDebt - repaid);
    return { cashAdded: netGain - repaid, repaid };
  }

  function recordVoyageStats(ship, c, net, pilotPaid = 0, isSRank = false) {
    if (ship) {
      ship.totalProfit = (ship.totalProfit || 0) + net;
      if (c && c.stormWear > 0) {
        ship.hull = Math.max(20, Math.round((ship.hull ?? 100) - c.stormWear));
      }
      // Subtle, realistic mechanical wear on engines & thrusters (never punishing!)
      const engWear = (c && c.stormBonus) ? 4 : (2 + Math.floor(Math.random() * 2));
      const thrWear = 1 + Math.floor(Math.random() * 2);
      ship.engineHealth = Math.max(25, Math.round((ship.engineHealth ?? 100) - engWear));
      ship.thrusterHealth = Math.max(25, Math.round((ship.thrusterHealth ?? 100) - thrWear));
    }
    if (pilotPaid > 0) company.totalPilotSpent = (company.totalPilotSpent || 0) + pilotPaid;
    if (c && c.stormBonus) company.stormTrips = (company.stormTrips || 0) + 1;
    if (c && ((c.from === 'marseille' && c.to === 'alger') || (c.from === 'alger' && c.to === 'marseille'))) {
      company.medShuttleDone = true;
    }
    if (isSRank) company.sRankCount = (company.sRankCount || 0) + 1;
  }

  function dispatchRegularLineLeg(ship) {
    const rl = ship.regularLine;
    if (!rl || ship.status !== 'idle') return false;
    const sc = D.getShipClass(ship.classId);
    const nextDestId = ship.portId === rl.portA ? rl.portB : rl.portA;
    const origin = D.getPort(ship.portId);
    const dest = D.getPort(nextDestId);
    if (!origin || !dest || origin.id === dest.id) return false;

    const cargoType = sc.cargos[0] || 'general';
    const cMeta = D.CARGO_TYPES[cargoType];
    const dist = D.routeDistanceNm(origin.id, dest.id);
    const rawC = {
      id: 'line_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      from: origin.id,
      to: dest.id,
      cargoType,
      title: `Ligne Régulière · ${cMeta.label.split(' ')[0]}`,
      distNm: dist,
      reward: Math.round((760 + dist * 0.35) * cMeta.baseRate * 1.05 / 10) * 10,
      fuelCost: Math.round((65 + dist * 0.055) * (0.78 + cMeta.baseRate * 0.20)),
      transitSec: Math.max(62, Math.min(240, Math.round(58 + dist / 48))),
      boom: false,
      stormBonus: false,
      stormWear: 0,
      vipMinLengthM: 0,
      pilotFee: Math.round(dest.pilotFee * (0.75 + cMeta.baseRate * 0.26)),
      isRegularLine: true,
    };
    const calc = D.computeContractForShip(rawC, ship);
    if (company.cash < calc.fuelCost) return false;

    company.cash -= calc.fuelCost;
    company.totalFuelSpent = (company.totalFuelSpent || 0) + calc.fuelCost;
    ship.status = 'sailing';
    ship.progress = 0;
    ship.contract = {
      ...rawC,
      reward: calc.reward,
      fuelCost: calc.fuelCost,
      pilotFee: calc.pilotFee,
      transitSec: calc.transitSec,
      tugsNeeded: calc.tugsNeeded,
      volumeLabel: calc.volumeLabel,
      isScaled: true,
    };
    return true;
  }

  // =========================================================================
  // 2. WORLD SIMULATION TICK (Player Transits + Regular Lines + Staff + Rivals)
  // =========================================================================
  function tickWorld(dt) {
    const scaledDt = dt * (company.timeScale || 1);
    let stateChanged = false;

    // 0) Rotate Global Market Boom Event every ~75s of world time!
    company.eventTimer = (company.eventTimer || 0) + scaledDt;
    if (company.eventTimer >= 75) {
      company.eventTimer = 0;
      const evts = D.MARKET_EVENTS;
      const curIdx = evts.findIndex((e) => company.marketEvent && e.title === company.marketEvent.title);
      company.marketEvent = evts[(curIdx + 1) % evts.length];
      const idleSel = company.fleet.find((s) => s.status === 'idle' && s.portId === selectedPortId);
      const selSc = idleSel ? D.getShipClass(idleSel.classId) : null;
      company.contractsByPort[selectedPortId] = D.generateContractsForPort(selectedPortId, 8, company.marketEvent, selSc ? selSc.cargos : null);
      stateChanged = true;
    }

    // 0a) Automatic Live Contract Board Refresh every 35s (never goes stale or empty!)
    company.contractRefreshTimer = (company.contractRefreshTimer || 0) + scaledDt;
    if (company.contractRefreshTimer >= 35) {
      company.contractRefreshTimer = 0;
      const portsToRefresh = new Set([selectedPortId]);
      for (const s of company.fleet) {
        if (s.status === 'idle') portsToRefresh.add(s.portId);
      }
      for (const pid of portsToRefresh) {
        const waitingShip = company.fleet.find((s) => s.status === 'idle' && s.portId === pid);
        const wsc = waitingShip ? D.getShipClass(waitingShip.classId) : null;
        company.contractsByPort[pid] = D.generateContractsForPort(pid, 8, company.marketEvent, wsc ? wsc.cargos : null);
      }
      if (activeScreen === 'hq' && activeTab === 'contracts') stateChanged = true;
    }

    // 0b) Gentle Fleet Crew & Insurance Upkeep every 90s of world time (never drains active cashflow!)
    if ((company.fleet || []).length > 0) {
      company.upkeepTimer = (company.upkeepTimer || 0) + scaledDt;
      if (company.upkeepTimer >= 90) {
        company.upkeepTimer = 0;
        const totalUpkeep = company.fleet.reduce((sum, s) => sum + ((D.getShipClass(s.classId) || {}).upkeep || 45), 0);
        if (totalUpkeep > 0 && company.cash > totalUpkeep) {
          company.cash = Math.max(0, company.cash - totalUpkeep);
          company.totalUpkeepSpent = (company.totalUpkeepSpent || 0) + totalUpkeep;
          if (activeScreen === 'hq') {
            showGameToast(`⚓ Frais équipage flotte : -${fmtEuro(totalUpkeep)}`, 'blue');
          }
          stateChanged = true;
        }
      }
    }

    // 1) Advance player ships sailing across oceans + Automated Regular Lines + 5s Auto-Pilot Countdown!
    for (const ship of company.fleet) {
      if (ship.status === 'idle' && ship.regularLine && ship.hull >= 25) {
        ship.lineWait = (ship.lineWait || 0) + scaledDt;
        if (ship.lineWait >= 2.0) {
          ship.lineWait = 0;
          if (dispatchRegularLineLeg(ship)) stateChanged = true;
        }
      }

      // Real-time 5-second countdown for arrived ships: auto-pays pilot & tugs if player doesn't answer!
      if (ship.status === 'arrived' && ship.contract && !ship.holdAtAnchor) {
        if (typeof ship.arrivalAutoTimer !== 'number' || !Number.isFinite(ship.arrivalAutoTimer)) {
          ship.arrivalAutoTimer = 5.0;
        }
        ship.arrivalAutoTimer = Math.max(0, ship.arrivalAutoTimer - dt);
        if ($('arrival-modal') && $('arrival-modal').classList.contains('open') && pendingArrivalShipUid === ship.uid) {
          updateArrivalCountdownUI(ship);
        }
        if (ship.arrivalAutoTimer <= 0) {
          completeArrivalWithPilot(ship.uid, true);
          stateChanged = true;
          continue;
        }
      }

      if (ship.status === 'sailing' && ship.contract) {
        const sc = D.getShipClass(ship.classId);
        const hull = Math.max(10, ship.hull || 100);
        const hullSpeed = hull < 85 ? (0.70 + 0.30 * (hull / 85)) : 1.0;
        const engMult = (ship.upgrades && ship.upgrades.engine) ? 1.18 : 1.0;
        const dur = Math.max(6, ship.contract.transitSec || 14);
        // Real speed factor already embedded in transitSec, apply live hull wear & small speed feel
        const speedFactor = ship.contract.isScaled ? hullSpeed : ((0.75 + sc.maxKnots / 22) * engMult * hullSpeed);
        ship.progress += (scaledDt * speedFactor) / dur;
        if (ship.progress >= 1) {
          ship.progress = 1;
          ship.status = 'arrived';
          ship.portId = ship.contract.to;
          stateChanged = true;

          // Check if an autonomous hired broker OR Regular Line Auto-Dock handles arrival!
          const broker = ship.managedByStaffUid
            ? (company.staff || []).find((st) => st.uid === ship.managedByStaffUid && st.autoDock)
            : null;
          const lineAuto = !!(ship.regularLine && ship.regularLine.autoDock);

          if (broker || lineAuto) {
            const c = ship.contract;
            const termDisc = hasTerminal(c.to) ? 0.50 : 0;
            const disc = Math.min(0.75, (broker ? (broker.pilotDiscount || 0) : 0.12) + termDisc);
            const discountedPilot = Math.round(c.pilotFee * (1 - disc));
            const net = Math.max(0, c.reward - discountedPilot);
            const { cashAdded } = applyLoanRepayment(net);
            company.cash += cashAdded;
            company.totalEarnings += net;
            company.completedContracts += 1;
            recordVoyageStats(ship, c, net, discountedPilot, false);

            const destPort = D.getPort(c.to);
            if (broker) {
              broker.revenueGenerated = (broker.revenueGenerated || 0) + net;
              broker.lastAction = `⚓ Amarré ${ship.name} à ${destPort.name.split('·')[0].trim()} (+${fmtEuro(net)})`;
              company.staffLog = [`${broker.avatar} ${broker.name} : ${ship.name} livré à ${destPort.name.split('·')[0].trim()} (+${fmtEuro(net)})`, ...(company.staffLog || [])].slice(0, 6);
            }
            ship.status = 'idle';
            ship.contract = null;
            ship.progress = 0;
            ship.arrivalAutoTimer = null;
            ship.holdAtAnchor = false;
            ship.trips = (ship.trips || 0) + 1;
            ship.managedByStaffUid = null;
            ship.lineWait = 0.8;
            ensurePortContracts(ship.portId, ship);
          } else {
            // Start 5-second real-time countdown -> auto-pays pilot & tugs if player does not respond!
            ship.arrivalAutoTimer = 5.0;
            ship.holdAtAnchor = false;
            const destPort = D.getPort(ship.contract.to);
            const brokerObj = ship.managedByStaffUid
              ? (company.staff || []).find((st) => st.uid === ship.managedByStaffUid)
              : null;
            if (brokerObj) {
              brokerObj.lastAction = `🧭 ${ship.name} devant ${destPort.name.split('·')[0].trim()} — auto-pilote dans 5s !`;
            }
            Audio.playBell();
            if (activeScreen === 'hq') {
              showGameToast(`⚓ ${ship.name} à ${destPort.name.split('·')[0].trim()} · 5s pour manœuvrer (sinon pilote auto)`, 'blue');
              if (!$('arrival-modal').classList.contains('open')) {
                openArrivalModal(ship.uid);
              }
            }
          }
        }
      }
    }

    // 1b) Autonomous Hired Maritime Brokers: Zero-Deadlock Multi-Ship Auto-Chartering & Payroll!
    const hired = company.staff || [];
    if (hired.length > 0) {
      for (const st of hired) {
        if (!st.autoCharter) continue;
        st.workTimer = (st.workTimer || 0) + scaledDt;
        if (st.workTimer < (st.speedSec || 8)) continue;
        st.workTimer = 0;

        const activeManaged = company.fleet.filter((s) => (s.status === 'sailing' || s.status === 'arrived') && s.managedByStaffUid === st.uid).length;
        if (activeManaged >= (st.maxShips || 1)) continue;

        // Check ALL idle non-line ships (never get stuck on the first ship!)
        const idleCandidates = company.fleet.filter((s) => s.status === 'idle' && !s.regularLine && s.hull >= 25);
        if (idleCandidates.length === 0) continue;

        let dispatched = false;
        for (const idleShip of idleCandidates) {
          // Auto-refresh port contracts if this ship has 0 matching offers (ZERO deadlocks!)
          ensurePortContracts(idleShip.portId, idleShip);
          let list = (company.contractsByPort[idleShip.portId] || [])
            .map((c) => ({ c, calc: D.computeContractForShip(c, idleShip) }))
            .filter((x) => x.calc.eligible);
          if (list.length === 0) {
            const isc = D.getShipClass(idleShip.classId);
            company.contractsByPort[idleShip.portId] = D.generateContractsForPort(idleShip.portId, 8, company.marketEvent, isc ? isc.cargos : null);
            list = (company.contractsByPort[idleShip.portId] || [])
              .map((c) => ({ c, calc: D.computeContractForShip(c, idleShip) }))
              .filter((x) => x.calc.eligible);
          }
          if (list.length === 0) continue;

          // Filter affordable fuel contracts first so cash shortage on a huge route doesn't stall a ship!
          const affordable = list.filter((x) => company.cash >= x.calc.fuelCost);
          if (affordable.length === 0) {
            const minFuel = Math.min(...list.map((x) => x.calc.fuelCost));
            st.lastAction = `⏳ Carburant insuffisant pour ${idleShip.name} (${fmtEuro(minFuel)})`;
            continue;
          }

          // Skill-based contract picking: poor brokers pick randomly, good/great/elite pick top-margin routes!
          let picked;
          if (st.tier === 'poor') {
            picked = affordable[Math.floor(Math.random() * affordable.length)];
          } else {
            const sorted = [...affordable].sort((a, b) => b.calc.netProfit - a.calc.netProfit);
            picked = st.tier === 'good' ? sorted[Math.min(sorted.length - 1, Math.floor(Math.random() * 2))] : sorted[0];
          }

          const { c: chosen, calc } = picked;
          const negMult = (1 + (st.negotiation || 0)) * (hasTerminal(idleShip.portId) ? 1.15 : 1.0);
          const negotiatedReward = Math.round((calc.reward * negMult) / 10) * 10;

          company.cash -= calc.fuelCost;
          company.totalFuelSpent = (company.totalFuelSpent || 0) + calc.fuelCost;
          idleShip.status = 'sailing';
          idleShip.progress = 0;
          idleShip.arrivalAutoTimer = null;
          idleShip.holdAtAnchor = false;
          idleShip.managedByStaffUid = st.uid;
          idleShip.contract = {
            ...chosen,
            reward: negotiatedReward,
            fuelCost: calc.fuelCost,
            pilotFee: calc.pilotFee,
            transitSec: calc.transitSec,
            tugsNeeded: calc.tugsNeeded,
            volumeLabel: calc.volumeLabel,
            isScaled: true,
            brokerName: st.name,
          };
          company.contractsByPort[idleShip.portId] = (company.contractsByPort[idleShip.portId] || []).filter((x) => x.id !== chosen.id);
          ensurePortContracts(idleShip.portId);

          const dest = D.getPort(chosen.to);
          st.contractsSigned = (st.contractsSigned || 0) + 1;
          st.lastAction = `📋 ${idleShip.name} (${calc.volumeLabel}) → ${dest.name.split('·')[0].trim()} (${fmtEuro(negotiatedReward)})`;
          company.staffLog = [`${st.avatar} ${st.name} a affrété ${idleShip.name} → ${dest.name.split('·')[0].trim()} (+${fmtEuro(negotiatedReward)})`, ...(company.staffLog || [])].slice(0, 6);
          stateChanged = true;
          dispatched = true;
          break;
        }
        if (dispatched) continue;
      }

      // Recurring Payroll Cycle every 90s of world time!
      company.payrollTimer = (company.payrollTimer || 0) + scaledDt;
      if (company.payrollTimer >= 90) {
        company.payrollTimer = 0;
        const totalPayroll = hired.reduce((sum, st) => sum + (st.salary || 0), 0);
        if (totalPayroll > 0 && company.cash > totalPayroll) {
          company.cash = Math.max(0, company.cash - totalPayroll);
          company.totalPayrollSpent = (company.totalPayrollSpent || 0) + totalPayroll;
          company.staffLog = [`💼 Paie de l’équipe (${hired.length} salarié${hired.length > 1 ? 's' : ''}) : -${fmtEuro(totalPayroll)}`, ...(company.staffLog || [])].slice(0, 6);
          stateChanged = true;
        }
      }
    }

    // 1c) Passive Dock & Private Dry-Dock Income (every 60s of scaled world time!)
    ensureInventoryAndAuctions();
    const ownedTerms = company.ownedTerminals || [];
    const ownedDrys = company.ownedDrydocks || [];
    if (ownedTerms.length > 0 || ownedDrys.length > 0) {
      company.dockIncomeTimer = (company.dockIncomeTimer || 0) + scaledDt;
      if (company.dockIncomeTimer >= 60) {
        company.dockIncomeTimer = 0;
        let dockRev = 0;
        for (const pid of ownedTerms) dockRev += D.getDockPassiveIncome(pid, false);
        for (const pid of ownedDrys) dockRev += D.getDockPassiveIncome(pid, true);
        if (dockRev > 0) {
          company.cash += dockRev;
          company.totalEarnings = (company.totalEarnings || 0) + dockRev;
          if (activeScreen === 'hq') {
            showGameToast(`🏢 Revenus Docks & Cales Sèches : +${fmtEuro(dockRev)} !`, 'green');
          }
          stateChanged = true;
        }
      }
    }

    // 1d) Live Maritime Auctions (Mises à prix : Docks, Cales Sèches & Navires saisis) with Rival Counter-Bidding & Escrow Refund!
    let openLots = 0;
    for (const lot of company.auctions) {
      if (lot.status !== 'open') continue;
      openLots++;
      lot.timeLeftSec = Math.max(0, (lot.timeLeftSec || 0) - dt);
      lot._rivalCd = (lot._rivalCd || (7 + Math.random() * 6)) - dt;
      if (lot._rivalCd <= 0 && lot.timeLeftSec > 4) {
        lot._rivalCd = 8 + Math.random() * 7;
        const nextRivalBid = lot.highestBidder ? (lot.currentBid + lot.minStep) : lot.startPrice;
        if (lot.highestBidder !== lot.rivalName && nextRivalBid <= lot.maxRivalBid) {
          if (lot.highestBidder === 'player' && (lot.playerEscrow || 0) > 0) {
            company.cash += lot.playerEscrow;
            lot.playerEscrow = 0;
            if (activeScreen === 'hq') {
              showGameToast(`🔨 ${lot.rivalName} surenchérit sur ${lot.title} (${fmtEuro(nextRivalBid)}) — mise remboursée !`, 'blue');
            }
          }
          lot.currentBid = nextRivalBid;
          lot.highestBidder = lot.rivalName;
          stateChanged = true;
        }
      }
      if (lot.timeLeftSec <= 0) {
        if (lot.highestBidder === 'player') {
          lot.status = 'won';
          lot.playerEscrow = 0;
          if (lot.kind === 'dock') {
            if (!company.ownedTerminals.includes(lot.portId)) company.ownedTerminals.push(lot.portId);
            Audio.playBell();
            showGameToast(`🔨 ADJUGÉ ! ${lot.title} acquis pour ${fmtEuro(lot.currentBid)} !`, 'green');
          } else if (lot.kind === 'drydock') {
            if (!company.ownedDrydocks.includes(lot.portId)) company.ownedDrydocks.push(lot.portId);
            if (!company.ownedTerminals.includes(lot.portId)) company.ownedTerminals.push(lot.portId);
            Audio.playBell();
            showGameToast(`🔨 ADJUGÉ ! ${lot.title} acquise (-85 % réparations + revenus) !`, 'green');
          } else if (lot.kind === 'ship') {
            const newShip = {
              uid: 'ship_' + Date.now() + '_' + Math.floor(Math.random() * 999),
              classId: lot.shipClassId,
              name: lot.shipName,
              liveryId: lot.liveryId || 'navy',
              portId: lot.portId || company.homePortId || 'marseille',
              hull: lot.condHull || 82,
              engineHealth: lot.condEng || 80,
              thrusterHealth: lot.condThr || 84,
              status: 'idle',
              contract: null,
              progress: 0,
              trips: 0,
              totalProfit: 0,
              upgrades: {},
            };
            company.fleet.push(newShip);
            ensurePortContracts(newShip.portId);
            Audio.playBell();
            showGameToast(`🔨 ADJUGÉ ! Navire "${lot.shipName}" (${lot.shipClassName}) livré à ${lot.portName} !`, 'green');
          } else if (lot.itemId) {
            company.inventory[lot.itemId] = (company.inventory[lot.itemId] || 0) + (lot.qty || 1);
            Audio.playBell();
            showGameToast(`🔨 ADJUGÉ ! Vous remportez ${lot.title} pour ${fmtEuro(lot.currentBid)} !`, 'green');
          }
        } else {
          lot.status = 'lost';
        }
        stateChanged = true;
      }
    }
    if (openLots === 0) {
      auctionRefreshDelay += dt;
      if (auctionRefreshDelay >= 8) {
        auctionRefreshDelay = 0;
        company.auctions = D.generateAuctionLots(company, 4);
        stateChanged = true;
      }
    }

    // 2) Advance 6 Competing AI Shipping Corporations live across 28 ports!
    for (const rival of (company.rivals || [])) {
      for (const rs of rival.ships) {
        rs.progress += scaledDt * rs.speed;
        if (rs.progress >= 1) {
          rs.progress = 0;
          const prevTo = rs.to;
          rs.from = prevTo;
          const others = D.PORTS.filter((p) => p.id !== prevTo);
          rs.to = others[Math.floor(Math.random() * others.length)].id;
          rival.cash += Math.round(3500 + Math.random() * 8500);
          if (rival.cash > rival.fleetCount * 240000 && rival.fleetCount < 20) {
            rival.fleetCount += 1;
          }
        }
      }
    }

    if (stateChanged) {
      D.saveCompany(company);
      renderHQTop();
      renderDrawer();
      if ($('workshop-modal') && $('workshop-modal').classList.contains('open')) renderWorkshopModal();
    }
  }

  // =========================================================================
  // 3. HQ RENDERING (Top Bar, Arrival Strip, Fleet / Contracts / Shipyard / Rivals)
  // =========================================================================
  function getRankings() {
    const entries = [
      {
        isPlayer: true,
        name: company.companyName,
        specialty: `${company.fleet.length} navire${company.fleet.length > 1 ? 's' : ''} · ${company.completedContracts} contrats`,
        color: '#ffd366',
        val: D.companyValuation(company),
        fleetCount: company.fleet.length,
      },
      ...(company.rivals || []).map((r) => ({
        isPlayer: false,
        name: r.name,
        specialty: r.specialty,
        color: r.color,
        val: Math.round(r.cash + r.fleetCount * 90000),
        fleetCount: r.fleetCount,
      })),
    ];
    entries.sort((a, b) => b.val - a.val);
    return entries;
  }

  function renderHQTop() {
    $('hq-company-name').textContent = company.companyName || 'MA COMPAGNIE MARITIME';
    $('hq-cash').textContent = fmtEuro(company.cash);
    const ranks = getRankings();
    const myRank = ranks.findIndex((e) => e.isPlayer) + 1;
    $('hq-rank').textContent = `#${myRank} / ${ranks.length}`;
    $('btn-speed').textContent = `${company.timeScale}×`;
    $('btn-map-layer').textContent = (company.mapLayer === 'nautical') ? '🗺️' : '🛰️';
    const empLbl = $('tab-empire-lbl');
    if (empLbl && D.CAREER_GOALS) {
      const claimed = company.claimedGoals || [];
      const readyGoals = D.CAREER_GOALS.filter((g) => !claimed.includes(g.id) && g.check(company)).length;
      empLbl.textContent = readyGoals > 0 ? `Empire 🎁${readyGoals}` : 'Empire';
    }

    const arrived = company.fleet.find((s) => s.status === 'arrived');
    const strip = $('arrival-strip');
    if (arrived && arrived.contract) {
      const dest = D.getPort(arrived.contract.to);
      const secTag = (!arrived.holdAtAnchor && typeof arrived.arrivalAutoTimer === 'number')
        ? ` · Pilote auto ${Math.ceil(arrived.arrivalAutoTimer)}s`
        : '';
      $('arrival-text').textContent = `⚓ ${arrived.name} devant ${dest.name.split('·')[0].trim()}${secTag}`;
      strip.classList.add('show');
      strip.onclick = () => openArrivalModal(arrived.uid);
    } else {
      strip.classList.remove('show');
    }

    const sailingCount = company.fleet.filter((s) => s.status === 'sailing').length;
    const rivalCount = (company.rivals || []).length;
    $('market-pill').textContent = sailingCount > 0
      ? `🌍 ${sailingCount} navire${sailingCount > 1 ? 's' : ''} en transit · 28 ports · ${rivalCount} concurrents`
      : `${company.marketEvent ? company.marketEvent.title : '🌍 28 grands ports mondiaux actifs'}`;
  }

  function renderMiniShipCanvas(canvas, classId, liveryHex, scaleMult = 1.0) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const sc = D.getShipClass(classId);
    const pxLen = Math.min(W * 0.84, 52 * sc.mapScale * scaleMult);
    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    window.CAP_WORLDMAP.drawTopDownShip(ctx, sc.id, liveryHex, pxLen, true, false, 0);
    ctx.restore();
  }

  function setTab(tab) {
    activeTab = tab;
    $('hq-drawer').classList.remove('collapsed');
    $('btn-collapse').textContent = '▾';
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    renderDrawer();
  }

  function renderDrawer() {
    const body = $('drawer-body');
    body.innerHTML = '';

    if (activeTab === 'fleet') renderFleetTab(body);
    else if (activeTab === 'contracts') renderContractsTab(body);
    else if (activeTab === 'staff') renderStaffTab(body);
    else if (activeTab === 'shipyard') renderShipyardTab(body);
    else renderRivalsTab(body);
  }

  // Reusable Region + 28 Port selector strip for Contracts & Shipyard tabs
  function buildRegionAndPortStrips(body, prioritizeIdleShips = false) {
    const regStrip = document.createElement('div');
    regStrip.className = 'port-chips';
    for (const reg of REGIONS) {
      const rb = document.createElement('button');
      rb.type = 'button';
      rb.className = 'port-chip region' + (reg === selectedRegion ? ' active' : '');
      rb.textContent = reg === 'Tous' ? '🌍 28 Ports' : reg;
      rb.onclick = () => {
        selectedRegion = reg;
        const match = D.PORTS.filter((p) => reg === 'Tous' || p.region === reg);
        if (match.length > 0 && !match.some((p) => p.id === selectedPortId)) {
          selectedPortId = match[0].id;
          worldMap.selectedPortId = selectedPortId;
          worldMap.focusOnLatLon(match[0].lat, match[0].lon, reg === 'Tous' ? 2.6 : 4.2);
          ensurePortContracts(selectedPortId);
        }
        renderDrawer();
      };
      regStrip.appendChild(rb);
    }
    body.appendChild(regStrip);

    let ports = D.PORTS.filter((p) => selectedRegion === 'Tous' || p.region === selectedRegion);
    if (prioritizeIdleShips) {
      ports = [...ports].sort((a, b) => {
        const aHas = company.fleet.some((s) => s.status === 'idle' && s.portId === a.id) ? 0 : 1;
        const bHas = company.fleet.some((s) => s.status === 'idle' && s.portId === b.id) ? 0 : 1;
        return aHas - bHas;
      });
    }

    const strip = document.createElement('div');
    strip.className = 'port-chips';
    const boomReg = company.marketEvent ? company.marketEvent.region : null;
    for (const p of ports) {
      const hasIdle = company.fleet.some((s) => s.status === 'idle' && s.portId === p.id);
      const isBoom = boomReg && p.region === boomReg;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'port-chip' + (p.id === selectedPortId ? ' active' : '');
      b.textContent = (hasIdle ? '🚢 ' : (isBoom ? '🔥 ' : '')) + p.name.split('·')[0].trim();
      b.onclick = () => {
        selectedPortId = p.id;
        worldMap.selectedPortId = p.id;
        worldMap.focusOnLatLon(p.lat, p.lon);
        ensurePortContracts(p.id);
        renderDrawer();
      };
      strip.appendChild(b);
    }
    body.appendChild(strip);
  }

  function healthColor(pct) {
    return pct >= 80 ? '#34d399' : (pct >= 55 ? '#fbbf24' : '#f87171');
  }

  function renderFleetTab(body) {
    ensureInventoryAndAuctions();
    const inv = company.inventory;
    const openAuc = (company.auctions || []).filter((l) => l.status === 'open').length;
    const ownedTerms = company.ownedTerminals || [];
    const ownedDrys = company.ownedDrydocks || [];

    // Top Maritime Auctions (Docks, Dry-Docks, Seized Ships) & Portable Sea Kits Card
    const wsCard = document.createElement('div');
    wsCard.className = 'hq-card starter';
    wsCard.innerHTML = `
      <div class="card-row">
        <div>
          <div class="card-title">🔨 Enchères (Docks &amp; Navires) &amp; Kits Mer</div>
          <div class="card-sub">Enchérissez sur des <strong>Docks privés</strong>, <strong>Cales sèches</strong> et <strong>Navires saisis</strong>, ou stockez des kits utilisables <strong>même en mer</strong>.</div>
        </div>
        <span class="badge gold">🔨 ${openAuc} lot${openAuc > 1 ? 's' : ''}</span>
      </div>
      <div class="card-row" style="flex-wrap:wrap;gap:5px;">
        <span class="badge green">🏢 ${ownedTerms.length} dock${ownedTerms.length > 1 ? 's' : ''} · ⚓ ${ownedDrys.length} cale${ownedDrys.length > 1 ? 's' : ''}</span>
        <span class="badge">🧰 Coque ×${inv.hull_kit || 0}</span>
        <span class="badge">⚙️ Mot. ×${inv.engine_kit || 0}</span>
        <span class="badge">🎛️ Prop. ×${inv.thruster_kit || 0}</span>
        <span class="badge gold">🔧 Caisse ×${inv.master_crate || 0}</span>
      </div>
      <div class="card-actions">
        <button class="btn-primary" id="btn-open-auctions" type="button">🔨 Enchères Docks &amp; Navires</button>
        <button class="btn-secondary" id="btn-open-shop" type="button">🧰 Boutique Kits</button>
      </div>
    `;
    body.appendChild(wsCard);
    wsCard.querySelector('#btn-open-auctions').onclick = () => openWorkshopModal('auctions');
    wsCard.querySelector('#btn-open-shop').onclick = () => openWorkshopModal('shop');

    if (company.fleet.length === 0) {
      const c = document.createElement('div');
      c.className = 'hq-card';
      c.innerHTML = `
        <div class="card-title">Aucun navire dans votre flotte</div>
        <div class="card-sub">Vous disposez de <strong>${fmtEuro(company.cash)}</strong>. Rendez-vous au <strong>Chantier</strong> pour commander votre premier bateau dans l’un des <strong>28 ports mondiaux</strong> !</div>
        <div class="card-actions"><button class="btn-primary" type="button" id="go-buy-first">Aller au Chantier →</button></div>
      `;
      body.appendChild(c);
      c.querySelector('#go-buy-first').onclick = () => setTab('shipyard');
      return;
    }

    for (const ship of company.fleet) {
      const sc = D.getShipClass(ship.classId);
      const curPort = D.getPort(ship.portId);
      if (!ship.upgrades) ship.upgrades = {};
      if (typeof ship.engineHealth !== 'number') ship.engineHealth = 100;
      if (typeof ship.thrusterHealth !== 'number') ship.thrusterHealth = 100;
      const resaleVal = Math.round(D.shipValue(ship) * 0.75);
      const hullPct = Math.round(ship.hull ?? 100);
      const engPct = Math.round(ship.engineHealth ?? 100);
      const thrPct = Math.round(ship.thrusterHealth ?? 100);
      const hullWarn = hullPct < 80;
      const repairCost = getDryDockCost(ship, sc);
      const dryDiscHere = hasDrydock(ship.portId);
      const termDiscHere = hasTerminal(ship.portId);
      const card = document.createElement('div');
      card.className = 'hq-card' + (ship.status === 'arrived' ? ' highlight' : '');

      const sysBarsHtml = `
        <div class="sys-bars">
          <div class="sys-item">
            <div class="sys-top"><span>Coque</span><span style="color:${healthColor(hullPct)}">${hullPct}%</span></div>
            <div class="sys-track"><div class="sys-fill" style="width:${hullPct}%;background:${healthColor(hullPct)};"></div></div>
          </div>
          <div class="sys-item">
            <div class="sys-top"><span>Moteurs</span><span style="color:${healthColor(engPct)}">${engPct}%</span></div>
            <div class="sys-track"><div class="sys-fill" style="width:${engPct}%;background:${healthColor(engPct)};"></div></div>
          </div>
          <div class="sys-item">
            <div class="sys-top"><span>Propuls.</span><span style="color:${healthColor(thrPct)}">${thrPct}%</span></div>
            <div class="sys-track"><div class="sys-fill" style="width:${thrPct}%;background:${healthColor(thrPct)};"></div></div>
          </div>
        </div>
      `;

      // Portable Repair Kits usable ANYWHERE (even while sailing in mid-ocean!)
      const kitBtns = [];
      if (hullPct < 98 && (inv.hull_kit || 0) > 0) {
        kitBtns.push(`<button class="kit-use-btn" data-kit="hull_kit" type="button">🧰 +35% Coque (×${inv.hull_kit})</button>`);
      }
      if (engPct < 98 && (inv.engine_kit || 0) > 0) {
        kitBtns.push(`<button class="kit-use-btn" data-kit="engine_kit" type="button">⚙️ +40% Mot. (×${inv.engine_kit})</button>`);
      }
      if (thrPct < 98 && (inv.thruster_kit || 0) > 0) {
        kitBtns.push(`<button class="kit-use-btn" data-kit="thruster_kit" type="button">🎛️ +45% Prop. (×${inv.thruster_kit})</button>`);
      }
      if ((hullPct < 98 || engPct < 98 || thrPct < 98) && (inv.master_crate || 0) > 0) {
        kitBtns.push(`<button class="kit-use-btn" data-kit="master_crate" type="button">🔧 +35% Tout (×${inv.master_crate})</button>`);
      }
      const kitRowHtml = kitBtns.length > 0 ? `<div class="kit-row">${kitBtns.join('')}</div>` : '';

      let statusBadge = '<span class="badge blue">AU PORT</span>';
      let bodyExtra = `<div class="card-sub">📍 ${curPort.name}${dryDiscHere ? ' <span style="color:#6ee7b7;font-weight:800;">⚓</span>' : (termDiscHere ? ' <span style="color:#6ee7b7;font-weight:800;">🏢</span>' : '')}${hullWarn ? ' · ⚠️ Coque usée' : ''} · Frais ${fmtEuro(sc.upkeep || 45)}/cycle · <span style="color:#ffe399;">💰 +${fmtEuro(ship.totalProfit || 0)}</span></div>`;
      let upgradesHtml = '';
      let lineHtml = '';
      let actionsHtml = '';

      // Regular Shuttle Line Status or Assignment Bar
      if (ship.regularLine) {
        const pA = D.getPort(ship.regularLine.portA).name.split('·')[0].trim();
        const pB = D.getPort(ship.regularLine.portB).name.split('·')[0].trim();
        lineHtml = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.38);border-radius:10px;padding:5px 8px;">
            <span style="font-size:10.5px;font-weight:800;color:#bae6fd;">🔁 NAVETTE : ${pA} ↔ ${pB}</span>
            <div style="display:flex;gap:4px;">
              <button class="staff-toggle ${ship.regularLine.autoDock ? 'on' : 'manual3d'}" data-act="line-autodock" type="button">${ship.regularLine.autoDock ? '🧑‍✈️ Pilote Auto' : '🧭 Manœuvre 3D'}</button>
              <button class="staff-toggle" data-act="line-stop" type="button" style="color:#fca5a5;">⏹</button>
            </div>
          </div>
        `;
      } else if (ship.status === 'idle') {
        const defaultTarget = ship.portId === 'marseille' ? 'alger' : (ship.portId === 'alger' ? 'marseille' : 'rotterdam');
        const opts = D.PORTS.filter((p) => p.id !== ship.portId)
          .map((p) => `<option value="${p.id}" ${p.id === defaultTarget ? 'selected' : ''}>${p.name.split('·')[0].trim()} (${p.country})</option>`)
          .join('');
        lineHtml = `
          <div style="display:flex;align-items:center;gap:5px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:4px 6px;">
            <span style="font-size:10px;font-weight:800;color:#93c5fd;white-space:nowrap;">🔁 Ligne :</span>
            <select data-act="line-select" style="flex:1;min-width:0;background:#081726;color:#e2ecf4;border:1px solid rgba(255,255,255,0.16);border-radius:7px;padding:4px 6px;font-size:10.5px;font-weight:700;">${opts}</select>
            <button class="staff-toggle on" data-act="line-start" type="button" style="white-space:nowrap;">Lancer</button>
          </div>
        `;
      }

      if (ship.status === 'sailing' && ship.contract) {
        const dest = D.getPort(ship.contract.to);
        const pct = Math.min(100, Math.round(ship.progress * 100));
        statusBadge = `<span class="badge gold">EN MER ${pct}%</span>`;
        bodyExtra = `
          <div class="card-sub">🧭 ${D.getPort(ship.contract.from).name.split('·')[0]} → <strong>${dest.name}</strong> · +${fmtEuro(ship.contract.reward)}${ship.contract.stormBonus ? ' ⛈️' : ''}</div>
          <div class="prog-bar"><div class="prog-fill" style="width:${pct}%"></div></div>
        `;
        actionsHtml = `<div class="card-actions"><button class="btn-secondary" data-act="focus" type="button">Suivre sur la carte</button></div>`;
      } else if (ship.status === 'arrived' && ship.contract) {
        const dest = D.getPort(ship.contract.to);
        statusBadge = '<span class="badge green">ARRIVÉ !</span>';
        bodyExtra = `<div class="card-sub">⚓ Devant <strong>${dest.name}</strong> — Pilote ou manœuvre manuelle 3D (+25 % prime) !</div>`;
        actionsHtml = `<div class="card-actions"><button class="btn-emerald" data-act="arrive" type="button">⚓ Choisir accostage</button></div>`;
      } else {
        const upgBtns = Object.values(D.UPGRADES).map((u) => {
          const owned = !!ship.upgrades[u.id];
          const cost = D.getUpgradeCost(sc, u.id);
          const canBuy = !owned && company.cash >= cost;
          return `<button type="button" class="upg-btn ${owned ? 'owned' : ''}" data-upg="${u.id}" ${owned || canBuy ? '' : 'disabled'}>
            <span>${u.icon} ${u.label}</span>
            <span>${owned ? '✓ Installé' : fmtEuro(cost)}</span>
          </button>`;
        }).join('');
        upgradesHtml = `<div class="upg-row">${upgBtns}</div>`;

        const discTag = dryDiscHere ? ' -85% Cale' : (termDiscHere ? ' -40% Terminal' : '');
        actionsHtml = `
          <div class="card-actions">
            <button class="btn-primary" data-act="contracts" type="button">Contrats</button>
            <button class="btn-secondary" data-act="practice" type="button">Manœuvre 3D</button>
            ${repairCost > 0
              ? `<button class="btn-secondary" data-act="repair" type="button" style="color:#fde68a;border-color:rgba(251,191,36,0.4);">🔧 Cale${discTag} (${fmtEuro(repairCost)})</button>`
              : `<button class="btn-danger" data-act="sell" type="button" title="Revendre pour financer un plus gros navire">Vendre (${fmtEuro(resaleVal)})</button>`}
          </div>
        `;
      }

      const liv = D.getLivery(ship.liveryId);
      card.innerHTML = `
        <div class="card-row">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <canvas class="ship-mini-canvas" width="76" height="36" style="width:76px;height:36px;"></canvas>
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:5px;">
                <div class="card-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ship.name}</div>
                <button class="rename-mini" data-act="rename" type="button" title="Renommer ce navire">✏️</button>
              </div>
              <div class="card-sub">${sc.name} · ${sc.capacityLabel} · <strong style="color:#ffe399;">×${(sc.capacityMult || 1).toFixed(1)} fret</strong></div>
            </div>
          </div>
          ${statusBadge}
        </div>
        ${bodyExtra}
        ${sysBarsHtml}
        ${kitRowHtml}
        ${lineHtml}
        ${upgradesHtml}
        ${actionsHtml}
      `;
      body.appendChild(card);
      renderMiniShipCanvas(card.querySelector('.ship-mini-canvas'), sc.id, liv.hex, 0.92);

      const bind = (sel, fn) => { const el = card.querySelector(sel); if (el) el.onclick = fn; };
      card.querySelectorAll('[data-kit]').forEach((btn) => {
        btn.onclick = () => applyPortableKitToShip(ship, btn.dataset.kit);
      });
      bind('[data-act="rename"]', () => {
        const next = prompt('Nouveau nom pour ce navire :', ship.name);
        if (next && next.trim()) {
          ship.name = next.trim().toUpperCase().slice(0, 24);
          D.saveCompany(company);
          renderHQTop();
          renderDrawer();
        }
      });
      bind('[data-act="line-start"]', () => {
        const sel = card.querySelector('[data-act="line-select"]');
        const destId = sel ? sel.value : 'alger';
        ship.regularLine = { portA: ship.portId, portB: destId, autoDock: false };
        ship.lineWait = 0;
        Audio.init();
        Audio.playBell();
        dispatchRegularLineLeg(ship);
        D.saveCompany(company);
        renderHQTop();
        renderDrawer();
      });
      bind('[data-act="line-autodock"]', () => {
        if (!ship.regularLine) return;
        ship.regularLine.autoDock = !ship.regularLine.autoDock;
        D.saveCompany(company);
        renderDrawer();
      });
      bind('[data-act="line-stop"]', () => {
        ship.regularLine = null;
        D.saveCompany(company);
        renderDrawer();
      });
      bind('[data-act="arrive"]', () => openArrivalModal(ship.uid));
      bind('[data-act="contracts"]', () => {
        company.selectedShipUid = ship.uid;
        selectedPortId = ship.portId;
        selectedRegion = 'Tous';
        worldMap.selectedPortId = ship.portId;
        worldMap.focusOnLatLon(curPort.lat, curPort.lon);
        setTab('contracts');
      });
      bind('[data-act="practice"]', () => launch3DManoeuvre(ship, null, curPort, true));
      bind('[data-act="focus"]', () => {
        const pB = D.getPort(ship.contract.to);
        worldMap.focusOnLatLon(pB.lat, pB.lon, 4.0);
      });
      bind('[data-act="repair"]', () => {
        if (company.cash >= repairCost) {
          company.cash -= repairCost;
          ship.hull = 100;
          ship.engineHealth = 100;
          ship.thrusterHealth = 100;
          Audio.playBell();
          showGameToast(`🔧 Grande Cale Sèche terminée sur ${ship.name} (100 % partout) !`, 'green');
          D.saveCompany(company);
          renderHQTop();
          renderDrawer();
        }
      });
      bind('[data-act="sell"]', () => {
        if (confirm(`Revendre ${ship.name} pour ${fmtEuro(resaleVal)} ?`)) {
          company.cash += resaleVal;
          company.fleet = company.fleet.filter((s) => s.uid !== ship.uid);
          Audio.playBell();
          D.saveCompany(company);
          renderHQTop();
          renderDrawer();
        }
      });
      card.querySelectorAll('[data-upg]').forEach((btn) => {
        const key = btn.dataset.upg;
        if (!ship.upgrades[key]) {
          btn.onclick = () => {
            const cost = D.getUpgradeCost(sc, key);
            if (company.cash >= cost) {
              company.cash -= cost;
              ship.upgrades[key] = true;
              Audio.playBell();
              D.saveCompany(company);
              renderHQTop();
              renderDrawer();
            }
          };
        }
      });
    }
  }

  function renderContractsTab(body) {
    // Live Global Market Boom Banner with 1-tap jump!
    if (company.marketEvent) {
      const ev = company.marketEvent;
      const b = document.createElement('div');
      b.className = 'boom-banner';
      b.innerHTML = `<span>${ev.title}</span><button class="port-chip active" id="btn-jump-boom" type="button">Voir →</button>`;
      body.appendChild(b);
      b.querySelector('#btn-jump-boom').onclick = () => {
        const target = D.PORTS.find((p) => p.region === ev.region) || D.PORTS[0];
        selectedRegion = ev.region;
        selectedPortId = target.id;
        worldMap.selectedPortId = target.id;
        worldMap.focusOnLatLon(target.lat, target.lon, 4.0);
        ensurePortContracts(target.id);
        renderDrawer();
      };
    }

    buildRegionAndPortStrips(body, true);

    const origin = D.getPort(selectedPortId);
    const idleHere = company.fleet.filter((s) => s.status === 'idle' && s.portId === selectedPortId);
    ensurePortContracts(selectedPortId, idleHere[0] || null);
    const ownsOriginTerminal = hasTerminal(origin.id);
    const ownsOriginDrydock = hasDrydock(origin.id);
    const termPrice = D.getTerminalPrice(origin.id);
    const dockRevHere = D.getDockPassiveIncome(origin.id, false);
    const dryRevHere = D.getDockPassiveIncome(origin.id, true);

    const photoCard = document.createElement('div');
    photoCard.className = 'port-photo-banner';
    photoCard.innerHTML = `
      <img src="${D.getPortCardUrl(origin.id)}" alt="${origin.name}" loading="lazy" />
      <div class="port-photo-overlay">
        <div class="port-photo-title">${origin.name}${ownsOriginDrydock ? ' · ⚓ CALE SÈCHE' : (ownsOriginTerminal ? ' · 🏢 VOTRE DOCK' : '')}</div>
        <div class="port-photo-sub">${origin.country} · ${origin.berthLabel} · Vent ${origin.windKnots} nds</div>
      </div>
    `;
    body.appendChild(photoCard);

    // Private Port Terminal & Dry-Dock Card (+Passive Revenue, +15% Fret, -50% Pilote, -40% / -85% Cale Sèche!)
    const termCard = document.createElement('div');
    termCard.className = 'terminal-card' + ((ownsOriginTerminal || ownsOriginDrydock) ? ' owned' : '');
    if (ownsOriginTerminal || ownsOriginDrydock) {
      const totalRevHere = (ownsOriginTerminal ? dockRevHere : 0) + (ownsOriginDrydock ? dryRevHere : 0);
      termCard.innerHTML = `
        <div class="card-row">
          <div class="card-title">${ownsOriginDrydock ? '⚓ Cale Sèche &amp; Dock Privé' : '🏢 Dock &amp; Terminal Privé'} · ${origin.name.split('·')[0].trim()}</div>
          <span class="badge green">✓ +${fmtEuro(totalRevHere)}/cycle</span>
        </div>
        <div class="card-sub" style="color:#a7f3d0;">Avantages actifs : <strong>+15 % Fret</strong> · <strong>-50 % Pilote</strong> · <strong>${ownsOriginDrydock ? '-85 % Réparations (Cale Privée)' : '-40 % Cale Sèche'}</strong></div>
      `;
    } else {
      const canBuyTerm = company.cash >= termPrice;
      termCard.innerHTML = `
        <div class="card-row">
          <div>
            <div class="card-title">🏢 Concession Dock &amp; Terminal Privé</div>
            <div class="card-sub">Rapporte <strong>+${fmtEuro(dockRevHere)}/cycle</strong> + <strong>+15 % fret</strong>, <strong>-50 % pilote</strong> et <strong>-40 % cale sèche</strong> à ${origin.name.split('·')[0].trim()} (ou tentez les <strong>Enchères</strong> !).</div>
          </div>
          <button class="${canBuyTerm ? 'btn-primary' : 'btn-secondary'}" id="btn-buy-terminal" ${canBuyTerm ? '' : 'disabled'} style="flex:0 0 auto;padding:7px 10px;font-size:10.5px;" type="button">🏢 Acquérir (${fmtEuro(termPrice)})</button>
        </div>
      `;
    }
    body.appendChild(termCard);
    const buyTermBtn = termCard.querySelector('#btn-buy-terminal');
    if (buyTermBtn) {
      buyTermBtn.onclick = () => {
        if (company.cash < termPrice || hasTerminal(origin.id)) return;
        company.cash -= termPrice;
        company.ownedTerminals = [...(company.ownedTerminals || []), origin.id];
        Audio.init();
        Audio.playBell();
        showGameToast(`🏢 Terminal Privé inauguré à ${origin.name.split('·')[0].trim()} ! (+15 % Fret, -50 % Pilote)`, 'green');
        D.saveCompany(company);
        renderHQTop();
        renderDrawer();
      };
    }

    // Active Ship Selector for Real Capacity-Scaled Contract Quotes!
    let activeShip = idleHere.find((s) => s.uid === company.selectedShipUid) || idleHere[0] || null;
    if (activeShip) company.selectedShipUid = activeShip.uid;

    if (idleHere.length > 0) {
      const shipStrip = document.createElement('div');
      shipStrip.className = 'port-chips';
      for (const s of idleHere) {
        const sc = D.getShipClass(s.classId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'port-chip' + (activeShip && activeShip.uid === s.uid ? ' active' : '');
        btn.textContent = `🚢 ${s.name} · ${sc.capacityLabel} (×${(sc.capacityMult || 1).toFixed(1)})`;
        btn.onclick = () => {
          company.selectedShipUid = s.uid;
          renderDrawer();
        };
        shipStrip.appendChild(btn);
      }
      body.appendChild(shipStrip);
    }

    const head = document.createElement('div');
    head.className = 'card-row';
    head.innerHTML = `<span class="card-sub"><strong>Contrats (${activeShip ? D.getShipClass(activeShip.classId).capacityLabel : 'base 140 t'}${ownsOriginTerminal ? ' · +15% Terminal' : ''})</strong></span><button class="port-chip" id="btn-refresh-c" type="button">↻ Nouvelles offres</button>`;
    body.appendChild(head);
    head.querySelector('#btn-refresh-c').onclick = () => {
      const aSc = activeShip ? D.getShipClass(activeShip.classId) : null;
      company.contractsByPort[selectedPortId] = D.generateContractsForPort(selectedPortId, 8, company.marketEvent, aSc ? aSc.cargos : null);
      D.saveCompany(company);
      renderDrawer();
    };

    const contracts = company.contractsByPort[selectedPortId] || [];
    for (const c of contracts) {
      const dest = D.getPort(c.to);
      const cm = D.CARGO_TYPES[c.cargoType];
      // Quote using the selected idle ship (or any eligible idle ship, or baseline trawler preview)
      const quoteShip = activeShip || idleHere.find((s) => D.computeContractForShip(c, s).eligible) || null;
      const baseCalc = D.computeContractForShip(c, quoteShip);
      const rewardFinal = ownsOriginTerminal ? Math.round((baseCalc.reward * 1.15) / 10) * 10 : baseCalc.reward;
      const calc = { ...baseCalc, reward: rewardFinal, netProfit: Math.max(0, rewardFinal - baseCalc.fuelCost) };
      const canSign = !!(quoteShip && calc.eligible && company.cash >= calc.fuelCost);
      const tugsTxt = calc.tugsNeeded > 0 ? ` + ${calc.tugsNeeded} remorq.` : '';

      let disabledReason = 'Aucun navire dispo ici';
      if (quoteShip && !calc.vipOk) disabledReason = `VIP : requiert navire ≥ ${c.vipMinLengthM} m`;
      else if (quoteShip && !calc.cargoOk) disabledReason = `Requiert ${cm.label}`;
      else if (quoteShip && company.cash < calc.fuelCost) disabledReason = `Carburant insuffisant (${fmtEuro(calc.fuelCost)})`;

      const card = document.createElement('div');
      card.className = 'hq-card' + (c.vipMinLengthM ? ' starter' : '');
      card.innerHTML = `
        <div class="card-row">
          <div class="card-title">${cm.icon} ${c.title}</div>
          <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
            ${ownsOriginTerminal ? '<span class="badge blue">🏢 +15%</span>' : ''}
            ${c.vipMinLengthM ? `<span class="badge gold">⭐ VIP ≥${c.vipMinLengthM}m</span>` : ''}
            ${c.stormBonus ? '<span class="badge red">⛈️ +30%</span>' : ''}
            ${c.boom ? '<span class="badge gold">🔥 BOOM</span>' : ''}
            <span class="badge green">+${fmtEuro(calc.reward)}</span>
          </div>
        </div>
        <div class="card-sub">
          Vers <strong>${dest.name}</strong> · ${c.distNm} nm (~${fmtDuration(calc.transitSec)}) · Charge : <strong>${calc.volumeLabel}</strong>
        </div>
        <div class="card-row">
          <span class="card-sub">Soute : -${fmtEuro(calc.fuelCost)} · Net <strong style="color:#6ee7b7;">+${fmtEuro(calc.netProfit)}</strong></span>
          <span class="card-sub">Pilote${tugsTxt} : ${fmtEuro(hasTerminal(c.to) ? Math.round(calc.pilotFee * 0.5) : calc.pilotFee)} (0 € en 3D)</span>
        </div>
        <div class="card-actions">
          ${canSign
            ? `<button class="btn-primary" data-sign="${c.id}" type="button">Signer · ${quoteShip.name} (${calc.volumeLabel})</button>`
            : `<button class="btn-secondary" disabled type="button">${disabledReason}</button>`}
        </div>
      `;
      body.appendChild(card);

      const signBtn = card.querySelector(`[data-sign="${c.id}"]`);
      if (signBtn && canSign) {
        signBtn.onclick = () => {
          Audio.init();
          Audio.playHorn(D.getShipClass(quoteShip.classId).hornFreq, 1.0);
          company.cash = Math.max(0, company.cash - calc.fuelCost);
          company.totalFuelSpent = (company.totalFuelSpent || 0) + calc.fuelCost;
          quoteShip.status = 'sailing';
          quoteShip.contract = {
            ...c,
            reward: calc.reward,
            fuelCost: calc.fuelCost,
            pilotFee: calc.pilotFee,
            transitSec: calc.transitSec,
            tugsNeeded: calc.tugsNeeded,
            volumeLabel: calc.volumeLabel,
            isScaled: true,
          };
          quoteShip.progress = 0;
          company.contractsByPort[selectedPortId] = contracts.filter((x) => x.id !== c.id);
          ensurePortContracts(selectedPortId);
          D.saveCompany(company);
          worldMap.focusOnLatLon((origin.lat + dest.lat) * 0.5, (origin.lon + dest.lon) * 0.5, c.distNm > 3500 ? 2.6 : 3.8);
          renderHQTop();
          setTab('fleet');
        };
      }
    }
  }

  // --- Workshop & Live Maritime Auctions Modal Controller (v18!) ---
  function openWorkshopModal(tab = 'auctions') {
    activeWorkshopTab = tab;
    ensureInventoryAndAuctions();
    $('workshop-modal').classList.add('open');
    renderWorkshopModal();
  }

  function renderWorkshopModal() {
    ensureInventoryAndAuctions();
    const cashEl = $('ws-cash-badge');
    if (cashEl) cashEl.textContent = fmtEuro(company.cash);
    if ($('ws-tab-auctions')) $('ws-tab-auctions').classList.toggle('active', activeWorkshopTab === 'auctions');
    if ($('ws-tab-shop')) $('ws-tab-shop').classList.toggle('active', activeWorkshopTab === 'shop');

    const body = $('workshop-body');
    if (!body) return;
    body.innerHTML = '';

    if (activeWorkshopTab === 'auctions') {
      const info = document.createElement('div');
      info.className = 'card-sub';
      info.innerHTML = 'Enchérissez contre les compagnies rivales sur des <strong>Docks privés</strong>, <strong>Cales sèches</strong> (revenus passifs + avantages port) et <strong>Navires saisis (-45 %)</strong> ! Si un rival surenchérit, votre mise est <strong>remboursée aussitôt</strong>.';
      body.appendChild(info);

      for (const lot of company.auctions) {
        const isLeading = lot.highestBidder === 'player';
        const nextBid = lot.highestBidder ? (lot.currentBid + lot.minStep) : lot.startPrice;
        const canBid = lot.status === 'open' && !isLeading && company.cash >= nextBid;
        const savePct = Math.max(0, Math.round((1 - nextBid / Math.max(1, lot.marketValue)) * 100));
        const sec = Math.ceil(lot.timeLeftSec || 0);

        const card = document.createElement('div');
        card.className = 'auc-card' + (isLeading ? ' leading' : '') + (lot.status !== 'open' ? ' closed' : '');
        let badgeHtml = `<span class="badge gold">⏱️ ${sec}s</span>`;
        if (lot.status === 'won') badgeHtml = '<span class="badge green">🏆 ADJUGÉ !</span>';
        else if (lot.status === 'lost') badgeHtml = '<span class="badge red">Terminé</span>';
        else if (isLeading) badgeHtml = `<span class="badge green">🏆 EN TÊTE · ${sec}s</span>`;

        const kindTag = lot.kind === 'dock'
          ? 'Concession Dock &amp; Terminal'
          : (lot.kind === 'drydock' ? 'Cale Sèche Privée' : (lot.kind === 'ship' ? 'Saisie Judiciaire · Navire' : 'Lot portuaire'));
        const wonTxt = lot.kind === 'ship'
          ? `✓ Navire livré à ${lot.portName}`
          : (lot.kind === 'drydock' ? `✓ Cale Sèche active à ${lot.portName}` : (lot.kind === 'dock' ? `✓ Dock actif à ${lot.portName}` : '✓ Livré'));

        const bidderTxt = lot.highestBidder === 'player'
          ? '<strong style="color:#6ee7b7;">Votre compagnie</strong>'
          : (lot.highestBidder ? `<strong style="color:#fca5a5;">${lot.highestBidder}</strong>` : 'Aucune offre · Mise à prix ouverte');

        card.innerHTML = `
          <div class="card-row">
            <div>
              <div class="card-title">${lot.icon || '🔨'} ${lot.title}</div>
              <div class="card-sub">📍 ${kindTag} · ${lot.portName} · Valeur <s style="opacity:0.7;">${fmtEuro(lot.marketValue)}</s></div>
            </div>
            ${badgeHtml}
          </div>
          ${lot.perkSummary ? `<div class="card-sub" style="color:#bae6fd;font-weight:700;">✨ ${lot.perkSummary}</div>` : ''}
          <div class="card-row">
            <span class="card-sub">Mise à prix : <strong>${fmtEuro(lot.startPrice)}</strong> · Offre : <strong style="color:#ffe399;">${fmtEuro(lot.currentBid)}</strong></span>
            <span class="card-sub">${bidderTxt}</span>
          </div>
          <div class="card-actions">
            ${lot.status !== 'open'
              ? `<button class="btn-secondary" disabled type="button">${lot.status === 'won' ? wonTxt : `Remporté par ${lot.highestBidder || lot.rivalName}`}</button>`
              : (isLeading
                ? `<button class="btn-emerald" disabled type="button">✓ Vous êtes en tête (${fmtEuro(lot.currentBid)}) · Attente fin</button>`
                : `<button class="btn-primary" data-bid="${lot.id}" ${canBid ? '' : 'disabled'} type="button">${canBid ? `🔨 Enchérir ${fmtEuro(nextBid)} (${savePct > 0 ? '-' + savePct + '%' : 'offre'})` : `Manque ${fmtEuro(nextBid - company.cash)}`}</button>`)}
          </div>
        `;
        body.appendChild(card);

        const bidBtn = card.querySelector(`[data-bid="${lot.id}"]`);
        if (bidBtn && canBid) {
          bidBtn.onclick = () => {
            if (lot.status !== 'open' || lot.highestBidder === 'player' || company.cash < nextBid) return;
            company.cash -= nextBid;
            lot.currentBid = nextBid;
            lot.highestBidder = 'player';
            lot.playerEscrow = nextBid;
            if (lot.timeLeftSec < 8) lot.timeLeftSec = 8; // Fair snipe buffer
            Audio.init();
            Audio.playBell();
            showGameToast(`🔨 Offre placée : ${fmtEuro(nextBid)} sur ${lot.title} !`, 'blue');
            D.saveCompany(company);
            renderHQTop();
            renderWorkshopModal();
          };
        }
      }
    } else {
      const info = document.createElement('div');
      info.className = 'card-sub';
      info.innerHTML = 'Kits de réparation immédiats au prix fixe — utilisables <strong>en un clic depuis l’onglet Flotte</strong>, même en plein océan !';
      body.appendChild(info);

      for (const item of D.REPAIR_ITEMS) {
        const owned = company.inventory[item.id] || 0;
        const canBuy = company.cash >= item.price;
        const card = document.createElement('div');
        card.className = 'hq-card';
        card.innerHTML = `
          <div class="card-row">
            <div>
              <div class="card-title">${item.icon} ${item.label}</div>
              <div class="card-sub">${item.desc}</div>
            </div>
            <span class="badge blue">Stock ×${owned}</span>
          </div>
          <div class="card-actions">
            <button class="${canBuy ? 'btn-primary' : 'btn-secondary'}" data-buy-kit="${item.id}" ${canBuy ? '' : 'disabled'} type="button">
              ${canBuy ? `${item.icon} Prendre en stock (${fmtEuro(item.price)})` : `Manque ${fmtEuro(item.price - company.cash)}`}
            </button>
          </div>
        `;
        body.appendChild(card);
        const buyBtn = card.querySelector(`[data-buy-kit="${item.id}"]`);
        if (buyBtn && canBuy) {
          buyBtn.onclick = () => {
            if (company.cash < item.price) return;
            company.cash -= item.price;
            company.inventory[item.id] = (company.inventory[item.id] || 0) + 1;
            Audio.init();
            Audio.playBell();
            showGameToast(`${item.icon} ${item.label} ajouté à votre stock !`, 'green');
            D.saveCompany(company);
            renderHQTop();
            renderDrawer();
            renderWorkshopModal();
          };
        }
      }
    }
  }

  if ($('ws-tab-auctions')) $('ws-tab-auctions').onclick = () => { activeWorkshopTab = 'auctions'; renderWorkshopModal(); };
  if ($('ws-tab-shop')) $('ws-tab-shop').onclick = () => { activeWorkshopTab = 'shop'; renderWorkshopModal(); };
  if ($('btn-ws-close')) $('btn-ws-close').onclick = () => $('workshop-modal').classList.remove('open');
  if ($('btn-ws-refresh')) {
    $('btn-ws-refresh').onclick = () => {
      // Refund any open player escrows before generating a fresh auction batch!
      for (const lot of (company.auctions || [])) {
        if (lot.status === 'open' && lot.highestBidder === 'player' && (lot.playerEscrow || 0) > 0) {
          company.cash += lot.playerEscrow;
          lot.playerEscrow = 0;
        }
      }
      company.auctions = D.generateAuctionLots(company, 4);
      D.saveCompany(company);
      renderHQTop();
      renderWorkshopModal();
    };
  }

  // --- Full-Screen Interactive 360° 3D Showroom & Baptism Controller ---
  let showroomIndex = 0;
  let selectedLiveryId = 'navy';
  let selectedFlagId = company.defaultFlagId || 'fr';
  const LIGHT_LABELS = ['🌅 SOIR', '☀️ JOUR', '🌙 NUIT'];

  function syncLightingButtons() {
    const lbl = LIGHT_LABELS[engine3d.lightingMode] || '☀️ JOUR';
    if ($('btn-light')) $('btn-light').textContent = lbl;
    if ($('btn-sr-light')) $('btn-sr-light').textContent = lbl;
    if ($('btn-title-light')) $('btn-title-light').textContent = lbl;
  }

  function cycleLightingMode() {
    engine3d.lightingMode = (engine3d.lightingMode + 1) % 3;
    syncLightingButtons();
  }

  function renderShowroomPanel() {
    const sc = D.SHIP_CLASSES[showroomIndex] || D.SHIP_CLASSES[0];
    const port = D.getPort(selectedPortId);
    const canBuy = company.cash >= sc.price;
    const sameCount = company.fleet.filter((s) => s.classId === sc.id).length;
    const defaultName = sameCount === 0 ? sc.defaultShipName : `${sc.defaultShipName} ${sameCount + 1}`;

    $('sr-cash-pill').textContent = fmtEuro(company.cash);
    $('sr-title').textContent = sc.name;
    $('sr-sub').textContent = `${showroomIndex + 1} / ${D.SHIP_CLASSES.length} · ${fmtEuro(sc.price)} · ${sc.capacityLabel} · ${sc.realLengthM || sc.length} m × ${sc.realBeamM || sc.beam} m`;
    $('sr-desc').textContent = sc.desc;
    $('sr-port-badge').textContent = `📍 ${port.name.split('·')[0].trim()}`;
    $('sr-name-input').value = defaultName;

    // AAA Visual Performance Stat Bars
    const spdPct = Math.min(100, Math.round((sc.maxKnots / 25) * 100));
    const lenPct = Math.min(100, Math.round(((sc.realLengthM || 80) / 400) * 100));
    const manPct = Math.min(100, Math.max(24, Math.round((sc.rudderTurn / 1.55) * 72 + (sc.hasSternThruster ? 28 : 0))));
    const powPct = Math.min(100, Math.round((sc.twinScrew ? 72 : 42) + (sc.accel / 4.2) * 28));
    if ($('sr-bars')) {
      $('sr-bars').innerHTML = `
        <div class="sr-bar-item"><div class="sr-bar-head"><span>VITESSE</span><span>${sc.maxKnots} nds</span></div><div class="sr-bar-track"><div class="sr-bar-fill" style="width:${spdPct}%"></div></div></div>
        <div class="sr-bar-item"><div class="sr-bar-head"><span>GABARIT</span><span>${sc.realLengthM || sc.length} m</span></div><div class="sr-bar-track"><div class="sr-bar-fill" style="width:${lenPct}%"></div></div></div>
        <div class="sr-bar-item"><div class="sr-bar-head"><span>MANIABILITÉ</span><span>${sc.hasSternThruster ? 'AV+AR' : 'AV'}</span></div><div class="sr-bar-track"><div class="sr-bar-fill" style="width:${manPct}%"></div></div></div>
        <div class="sr-bar-item"><div class="sr-bar-head"><span>PROPULSION</span><span>${sc.twinScrew ? 'Bimoteur' : 'Mono'}</span></div><div class="sr-bar-track"><div class="sr-bar-fill" style="width:${powPct}%"></div></div></div>
      `;
    }

    const cargosTxt = sc.cargos.map((k) => `${D.CARGO_TYPES[k].icon} ${D.CARGO_TYPES[k].label.split(' ')[0]}`).join(' · ');
    $('sr-specs').innerHTML = `
      <span class="badge blue">${sc.twinScrew ? '⚙️ Bimoteur' : '⚙️ Monomoteur'}</span>
      <span class="badge">${sc.hasSternThruster ? '💨 Prop. AV+AR' : '💨 Prop. AV'}</span>
      <span class="badge">${cargosTxt}</span>
    `;

    const livRow = $('sr-liveries');
    livRow.innerHTML = '';
    for (const liv of D.SHIP_LIVERIES) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'livery-swatch' + (liv.id === selectedLiveryId ? ' active' : '');
      sw.style.background = liv.hex;
      sw.title = liv.name;
      sw.onclick = () => {
        selectedLiveryId = liv.id;
        livRow.querySelectorAll('.livery-swatch').forEach((el, i) => el.classList.toggle('active', D.SHIP_LIVERIES[i].id === selectedLiveryId));
        engine3d.setShowroomShip(sc, selectedLiveryId, $('sr-name-input').value || defaultName, selectedFlagId);
      };
      livRow.appendChild(sw);
    }

    const flagRow = $('sr-flags');
    if (flagRow && D.SHIP_FLAGS) {
      flagRow.innerHTML = '';
      for (const fl of D.SHIP_FLAGS) {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'flag-chip' + (fl.id === selectedFlagId ? ' active' : '');
        fb.textContent = fl.label.split(' ')[0] + ' ' + fl.short;
        fb.title = `Pavillon : ${fl.label}`;
        fb.onclick = () => {
          selectedFlagId = fl.id;
          company.defaultFlagId = fl.id;
          flagRow.querySelectorAll('.flag-chip').forEach((el, i) => el.classList.toggle('active', D.SHIP_FLAGS[i].id === selectedFlagId));
          engine3d.setShowroomFlag(selectedFlagId);
          D.saveCompany(company);
        };
        flagRow.appendChild(fb);
      }
    }

    $('sr-name-input').oninput = () => {
      engine3d.setShowroomName($('sr-name-input').value || defaultName);
    };

    const buyBtn = $('btn-sr-buy');
    buyBtn.disabled = !canBuy;
    buyBtn.textContent = canBuy
      ? `⚓ BAPTISER (${fmtEuro(sc.price)})`
      : `Manque ${fmtEuro(sc.price - company.cash)}`;

    engine3d.setShowroomShip(sc, selectedLiveryId, $('sr-name-input').value || defaultName, selectedFlagId);
  }

  function open3DShowroom(classIdx) {
    showroomIndex = ((classIdx % D.SHIP_CLASSES.length) + D.SHIP_CLASSES.length) % D.SHIP_CLASSES.length;
    const sc = D.SHIP_CLASSES[showroomIndex];
    selectedLiveryId = sc.id === 'tanker' ? 'obsidian' : (sc.id === 'bulker' ? 'crimson' : 'navy');

    activeScreen = 'showroom';
    $('hq-screen').classList.remove('active');
    $('sim-screen').classList.add('active');
    $('title-hud').classList.remove('active');
    $('bridge-hud').style.display = 'none';
    $('showroom-hud').classList.add('active');
    $('debrief-modal').classList.remove('open');

    engine3d.stage = 6;
    engine3d.startShowroom({ shipClass: sc, liveryId: selectedLiveryId, shipName: sc.defaultShipName, flagId: selectedFlagId });
    syncLightingButtons();
    renderShowroomPanel();
  }

  $('btn-sr-back').onclick = () => {
    engine3d.stopSession();
    activeScreen = 'hq';
    $('showroom-hud').classList.remove('active');
    $('title-hud').classList.remove('active');
    $('bridge-hud').style.display = '';
    $('sim-screen').classList.remove('active');
    $('hq-screen').classList.add('active');
    renderHQTop();
    renderDrawer();
  };
  if ($('btn-sr-test')) {
    $('btn-sr-test').onclick = () => {
      const sc = D.SHIP_CLASSES[showroomIndex] || D.SHIP_CLASSES[0];
      const customName = ($('sr-name-input').value || sc.defaultShipName).trim().toUpperCase().slice(0, 24) || sc.defaultShipName;
      const demoShip = { uid: 'trial_' + sc.id, classId: sc.id, name: `${customName} (ESSAI)`, liveryId: selectedLiveryId, flagId: selectedFlagId, hull: 100, portId: selectedPortId };
      launch3DManoeuvre(demoShip, null, D.getPort(selectedPortId), true);
    };
  }
  $('btn-sr-light').onclick = cycleLightingMode;
  $('btn-sr-prev').onclick = () => {
    showroomIndex = (showroomIndex - 1 + D.SHIP_CLASSES.length) % D.SHIP_CLASSES.length;
    renderShowroomPanel();
  };
  $('btn-sr-next').onclick = () => {
    showroomIndex = (showroomIndex + 1) % D.SHIP_CLASSES.length;
    renderShowroomPanel();
  };
  $('btn-sr-buy').onclick = () => {
    const sc = D.SHIP_CLASSES[showroomIndex];
    if (!sc || company.cash < sc.price) return;
    const customName = ($('sr-name-input').value || sc.defaultShipName).trim().toUpperCase().slice(0, 24) || sc.defaultShipName;
    Audio.init();
    Audio.playBell();
    Audio.playHorn(sc.hornFreq, 1.1);
    company.cash -= sc.price;
    const newShip = {
      uid: 'ship_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      classId: sc.id,
      name: customName,
      liveryId: selectedLiveryId,
      flagId: selectedFlagId,
      portId: selectedPortId,
      hull: 100,
      engineHealth: 100,
      thrusterHealth: 100,
      status: 'idle',
      contract: null,
      progress: 0,
      trips: 0,
      totalProfit: 0,
      upgrades: {},
    };
    company.fleet.push(newShip);
    company.selectedShipUid = newShip.uid;
    ensurePortContracts(selectedPortId);
    D.saveCompany(company);

    engine3d.stopSession();
    activeScreen = 'hq';
    $('showroom-hud').classList.remove('active');
    $('bridge-hud').style.display = '';
    $('sim-screen').classList.remove('active');
    $('hq-screen').classList.add('active');
    renderHQTop();
    setTab('contracts');
  };

  function renderStaffTab(body) {
    const hired = company.staff || [];
    const totalPayroll = hired.reduce((s, st) => s + (st.salary || 0), 0);
    const totalCap = hired.reduce((s, st) => s + (st.autoCharter ? (st.maxShips || 1) : 0), 0);

    // 1) HR & Payroll Control Summary Card
    const summary = document.createElement('div');
    summary.className = 'hq-card highlight';
    summary.innerHTML = `
      <div class="card-row">
        <div>
          <div class="card-title">👔 Bureau d’Affrètement &amp; RH</div>
          <div class="card-sub">Vos agents trouvent et lancent les missions seuls. <strong>Par défaut, vous choisissez à l’arrivée si vous manœuvrez en 3D ou payez le pilote !</strong></div>
        </div>
        <span class="badge gold">${hired.length} salarié${hired.length > 1 ? 's' : ''}</span>
      </div>
      <div class="card-badges">
        <span class="badge green">🤖 Capacité auto : ${totalCap} navire${totalCap > 1 ? 's' : ''}</span>
        <span class="badge ${totalPayroll > 0 ? 'red' : ''}">💼 Salaires : ${fmtEuro(totalPayroll)} / cycle</span>
      </div>
    `;
    if ((company.staffLog || []).length > 0) {
      const logBox = document.createElement('div');
      logBox.style.cssText = 'font-size:10.5px;color:#cbd5e1;background:rgba(0,0,0,0.28);border-radius:9px;padding:7px 9px;display:flex;flex-direction:column;gap:3px;border:1px solid rgba(255,255,255,0.06);';
      logBox.innerHTML = company.staffLog.slice(0, 3).map((l) => `<div>${l}</div>`).join('');
      summary.appendChild(logBox);
    }
    body.appendChild(summary);

    // 2) Active Hired Team Section
    if (hired.length > 0) {
      const secH = document.createElement('div');
      secH.className = 'card-sub';
      secH.style.cssText = 'font-weight:800;color:#ffe18f;letter-spacing:0.4px;text-transform:uppercase;margin:2px 2px 0;';
      secH.textContent = `Mon Équipe en Poste (${hired.length})`;
      body.appendChild(secH);

      for (const st of hired) {
        const starsTxt = '★'.repeat(st.stars) + '☆'.repeat(Math.max(0, 5 - st.stars));
        const negPct = Math.round((st.negotiation || 0) * 100);
        const card = document.createElement('div');
        card.className = 'hq-card';
        card.innerHTML = `
          <div class="card-row">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="font-size:24px;">${st.avatar}</span>
              <div style="min-width:0;">
                <div class="card-title">${st.name} <span style="font-size:11px;color:${st.tierColor};">${starsTxt}</span></div>
                <div class="card-sub">${st.tierLabel} · ${st.specialty} · Salaire ${fmtEuro(st.salary)}/cycle</div>
              </div>
            </div>
            <span class="badge ${negPct >= 0 ? 'green' : 'red'}">${negPct >= 0 ? '+' : ''}${negPct}% fret</span>
          </div>
          <div class="card-sub" style="color:#93c5fd;">${st.lastAction || 'En recherche de fret...'}</div>
          <div class="card-badges">
            <span class="badge">🚢 Max ${st.maxShips} navire${st.maxShips > 1 ? 's' : ''}</span>
            <span class="badge blue">📋 ${st.contractsSigned || 0} contrats</span>
            <span class="badge gold">💰 ${fmtEuro(st.revenueGenerated || 0)} générés</span>
          </div>
          <div class="card-actions" style="flex-wrap:wrap;">
            <button class="staff-toggle ${st.autoCharter ? 'on' : ''}" data-act="toggle-charter" type="button">🤖 Missions : ${st.autoCharter ? 'AUTO ON' : 'PAUSE'}</button>
            <button class="staff-toggle ${st.autoDock ? 'on' : 'manual3d'}" data-act="toggle-dock" type="button">${st.autoDock ? '🧑‍✈️ Accostage : PILOTE AUTO' : '🧭 Accostage : MANUEL 3D'}</button>
            <button class="btn-secondary" data-act="fire" type="button" style="flex:0.55;padding:6px 8px;font-size:11px;color:#fca5a5;border-color:rgba(248,113,113,0.35);">Licencier</button>
          </div>
        `;
        card.querySelector('[data-act="toggle-charter"]').onclick = () => {
          st.autoCharter = !st.autoCharter;
          st.lastAction = st.autoCharter ? '🤖 Recherche active de contrats...' : '⏸️ En pause (contrôle manuel)';
          D.saveCompany(company);
          renderDrawer();
        };
        card.querySelector('[data-act="toggle-dock"]').onclick = () => {
          st.autoDock = !st.autoDock;
          showGameToast(
            st.autoDock
              ? `🧑‍✈️ ${st.name} : accostage Pilote Auto activé`
              : `🧭 ${st.name} : vous choisirez la manœuvre 3D à chaque arrivée !`,
            st.autoDock ? 'green' : 'blue'
          );
          D.saveCompany(company);
          renderDrawer();
        };
        card.querySelector('[data-act="fire"]').onclick = () => {
          company.staff = company.staff.filter((x) => x.uid !== st.uid);
          company.fleet.forEach((s) => { if (s.managedByStaffUid === st.uid) s.managedByStaffUid = null; });
          D.saveCompany(company);
          renderHQTop();
          renderDrawer();
        };
        body.appendChild(card);
      }
    }

    // 3) Recruitment Pool (Candidates from Mediocre to Elite!)
    const poolHead = document.createElement('div');
    poolHead.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin:4px 2px 0;';
    poolHead.innerHTML = `
      <span class="card-sub" style="font-weight:800;color:#7dd3fc;letter-spacing:0.4px;text-transform:uppercase;">Candidats à Recruter (CV)</span>
      <button id="btn-refresh-cv" class="mini-ctrl" style="padding:5px 9px;font-size:10.5px;" type="button">🔄 Nouveaux CV (300 €)</button>
    `;
    body.appendChild(poolHead);
    poolHead.querySelector('#btn-refresh-cv').onclick = () => {
      if (company.cash < 300) return;
      company.cash -= 300;
      company.candidates = D.generateStaffCandidates(7);
      D.saveCompany(company);
      renderHQTop();
      renderDrawer();
    };

    if (!company.candidates || company.candidates.length === 0) {
      company.candidates = D.generateStaffCandidates(7);
    }

    for (const cand of company.candidates) {
      const canAfford = company.cash >= cand.hireCost;
      const starsTxt = '★'.repeat(cand.stars) + '☆'.repeat(Math.max(0, 5 - cand.stars));
      const negPct = Math.round((cand.negotiation || 0) * 100);
      const negBar = Math.max(12, Math.min(100, Math.round((cand.negotiation + 0.12) * 165)));
      const spdBar = Math.max(14, Math.min(100, Math.round((1 - (cand.speedSec - 2) / 22) * 100)));
      const capBar = Math.min(100, Math.round((cand.maxShips / 5) * 100));

      const card = document.createElement('div');
      card.className = 'hq-card';
      card.innerHTML = `
        <div class="card-row">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span style="font-size:24px;">${cand.avatar}</span>
            <div style="min-width:0;">
              <div class="card-title">${cand.name}</div>
              <div class="card-sub"><span style="color:${cand.tierColor};font-weight:800;">${starsTxt} ${cand.tierLabel}</span> · ${cand.origin}</div>
            </div>
          </div>
          <span class="badge gold">${fmtEuro(cand.hireCost)}</span>
        </div>
        <div class="card-sub" style="font-size:11px;line-height:1.3;">${cand.bio}</div>
        <div class="card-badges">
          <span class="badge blue">🧭 Accostage : Manœuvre 3D au choix (ou Pilote Auto)</span>
        </div>
        <div class="staff-stat-row">
          <div class="staff-stat-box">
            <div class="staff-stat-lbl">Négociation</div>
            <div class="staff-stat-val" style="color:${negPct >= 15 ? '#6ee7b7' : (negPct < 0 ? '#fca5a5' : '#e2e8f0')}">${negPct >= 0 ? '+' : ''}${negPct}%</div>
            <div class="staff-bar"><div style="width:${negBar}%;background:${negPct < 0 ? '#f87171' : '#34d399'};"></div></div>
          </div>
          <div class="staff-stat-box">
            <div class="staff-stat-lbl">Rapidité</div>
            <div class="staff-stat-val">${cand.speedSec}s / fret</div>
            <div class="staff-bar"><div style="width:${spdBar}%;background:#38bdf8;"></div></div>
          </div>
          <div class="staff-stat-box">
            <div class="staff-stat-lbl">Flotte / Salaire</div>
            <div class="staff-stat-val">${cand.maxShips} nav. · ${fmtEuro(cand.salary)}</div>
            <div class="staff-bar"><div style="width:${capBar}%;background:${cand.tierColor};"></div></div>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn-primary" ${canAfford ? '' : 'disabled'} type="button">${canAfford ? `👔 RECRUTER (${fmtEuro(cand.hireCost)} + ${fmtEuro(cand.salary)}/cycle)` : `Manque ${fmtEuro(cand.hireCost - company.cash)}`}</button>
        </div>
      `;
      card.querySelector('.btn-primary').onclick = () => {
        if (company.cash < cand.hireCost) return;
        Audio.init();
        Audio.playBell();
        company.cash -= cand.hireCost;
        company.staff = company.staff || [];
        company.staff.push({ ...cand, autoDock: false, workTimer: 0.8 });
        company.candidates = company.candidates.filter((x) => x.uid !== cand.uid);
        company.staffLog = [`🎉 ${cand.name} (${cand.tierLabel}) rejoint votre compagnie (Accostage 3D au choix) !`, ...(company.staffLog || [])].slice(0, 6);
        showGameToast(`👔 ${cand.name} recruté ! Vous gardez la main sur les manœuvres 3D.`, 'green');
        D.saveCompany(company);
        renderHQTop();
        renderDrawer();
      };
      body.appendChild(card);
    }
  }

  function renderShipyardTab(body) {
    buildRegionAndPortStrips(body, false);

    if (company.fleet.length === 0) {
      const intro = document.createElement('div');
      intro.className = 'hq-card starter';
      intro.innerHTML = `
        <div class="card-title">⚓ Chantier Naval · 12 Maquettes 3D !</div>
        <div class="card-sub">Vous démarrez avec <strong>${fmtEuro(company.cash)}</strong>. <strong>Cliquez sur n’importe quel navire</strong> pour l’inspecter en <strong>Showroom 3D à 360°</strong>, choisir sa couleur, son nom et décider si vous l’achetez !</div>
      `;
      body.appendChild(intro);
    }

    const selPortShort = D.getPort(selectedPortId).name.split('·')[0].trim();
    D.SHIP_CLASSES.forEach((sc, idx) => {
      const canBuy = company.cash >= sc.price;
      const cargosTxt = sc.cargos.map((k) => `${D.CARGO_TYPES[k].icon} ${D.CARGO_TYPES[k].label.split(' ')[0]}`).join(' · ');
      const defaultLiv = sc.id === 'tanker' ? '#1e293b' : (sc.id === 'bulker' ? '#b91c1c' : '#1e40af');
      const card = document.createElement('div');
      card.className = 'hq-card clickable';
      card.innerHTML = `
        <div class="card-row">
          <div style="display:flex;align-items:center;gap:9px;">
            <canvas class="ship-mini-canvas" width="82" height="38" style="width:82px;height:38px;"></canvas>
            <div>
              <div class="card-title">${sc.name}</div>
              <div class="card-sub">${sc.role} · ${sc.capacityLabel} · ${sc.realLengthM || sc.length} m</div>
            </div>
          </div>
          <span class="badge ${canBuy ? 'gold' : ''}">${fmtEuro(sc.price)}</span>
        </div>
        <div class="card-sub">${sc.desc}</div>
        <div class="card-row" style="flex-wrap:wrap;gap:4px;">
          <span class="badge gold">💰 ×${(sc.capacityMult || 1).toFixed(1)} fret</span>
          <span class="badge blue">${sc.twinScrew ? '⚙️ Bimoteur' : '⚙️ Monomoteur'}</span>
          <span class="badge">${sc.hasSternThruster ? '💨 Prop. AV + AR' : '💨 Prop. Étrave'}</span>
          <span class="badge">⚓ ${fmtEuro(sc.upkeep || 90)}/cycle</span>
        </div>
        <div class="card-sub" style="font-size:10.5px;">Cargaisons : ${cargosTxt}</div>
        <div class="card-actions">
          <button class="${canBuy ? 'btn-primary' : 'btn-secondary'}" data-inspect="${sc.id}" type="button">
            ${canBuy ? `👁️ Inspecter en 3D & Commander (${selPortShort})` : `👁️ Inspecter la maquette 3D (${fmtEuro(sc.price)})`}
          </button>
        </div>
      `;
      body.appendChild(card);
      renderMiniShipCanvas(card.querySelector('.ship-mini-canvas'), sc.id, defaultLiv, 1.0);
      card.onclick = () => open3DShowroom(idx);
    });
  }

  function renderRivalsTab(body) {
    const debt = company.loanDebt || 0;
    const claimed = company.claimedGoals || [];

    // 1) Bilan Financier & Navire Star
    let starShip = null;
    for (const s of (company.fleet || [])) {
      if (!starShip || (s.totalProfit || 0) > (starShip.totalProfit || 0)) starShip = s;
    }
    const totalCosts = (company.totalFuelSpent || 0) + (company.totalPilotSpent || 0) + (company.totalUpkeepSpent || 0) + (company.totalPayrollSpent || 0);
    const finCard = document.createElement('div');
    finCard.className = 'hq-card highlight';
    finCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">📊 Bilan Financier de l’Empire</div>
        <span class="badge green">${fmtEuro(D.companyValuation(company))}</span>
      </div>
      <div class="staff-stat-row">
        <div class="staff-stat-box">
          <div class="staff-stat-lbl">Revenus nets</div>
          <div class="staff-stat-val" style="color:#6ee7b7;">+${fmtEuro(company.totalEarnings || 0)}</div>
        </div>
        <div class="staff-stat-box">
          <div class="staff-stat-lbl">Charges totales</div>
          <div class="staff-stat-val" style="color:#fca5a5;">-${fmtEuro(totalCosts)}</div>
        </div>
        <div class="staff-stat-box">
          <div class="staff-stat-lbl">Accostages 3D</div>
          <div class="staff-stat-val" style="color:#ffe399;">${company.manualDockings || 0} (${company.sRankCount || 0} S)</div>
        </div>
      </div>
      ${starShip && (starShip.totalProfit || 0) > 0
        ? `<div class="card-sub">🏆 Navire star : <strong>${starShip.name}</strong> (<span style="color:#6ee7b7;">+${fmtEuro(starShip.totalProfit)}</span>) · Équipage : <strong>${fmtEuro(company.totalUpkeepSpent || 0)}</strong></div>`
        : `<div class="card-sub">Contrats livrés : <strong>${company.completedContracts || 0}</strong> · Frais équipage &amp; RH : <strong>${fmtEuro((company.totalUpkeepSpent || 0) + (company.totalPayrollSpent || 0))}</strong></div>`}
    `;
    body.appendChild(finCard);

    // 2) Banque Maritime (3 Paliers de Prêts + Remboursement Anticipé)
    const bankCard = document.createElement('div');
    bankCard.className = 'hq-card starter';
    if (debt > 0) {
      bankCard.innerHTML = `
        <div class="card-row">
          <div class="card-title">🏦 Banque Maritime</div>
          <span class="badge red">Dette : ${fmtEuro(debt)}</span>
        </div>
        <div class="card-sub">Remboursement automatique de 20 % sur vos prochains contrats, ou soldez votre prêt en un clic :</div>
        <div class="card-actions">
          <button class="btn-emerald" id="btn-loan-repay" ${company.cash >= debt ? '' : 'disabled'} type="button">Solder le prêt (${fmtEuro(debt)})</button>
        </div>
      `;
      body.appendChild(bankCard);
      const repayBtn = bankCard.querySelector('#btn-loan-repay');
      if (repayBtn) {
        repayBtn.onclick = () => {
          if (company.cash >= debt) {
            company.cash -= debt;
            company.loanDebt = 0;
            Audio.playBell();
            showGameToast('🏦 Prêt maritime soldé ! Plus aucune dette.', 'green');
            D.saveCompany(company);
            renderHQTop();
            renderDrawer();
          }
        };
      }
    } else {
      const fleetCount = (company.fleet || []).length;
      const loanBtns = D.BANK_LOANS.map((ln) => {
        const unlocked = fleetCount >= ln.minFleet;
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.09);border-radius:10px;">
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:800;color:#fff;">${ln.label} · <span style="color:#6ee7b7;">+${fmtEuro(ln.principal)}</span></div>
              <div style="font-size:10px;color:rgba(203,222,236,0.75);">${unlocked ? `À rembourser ${fmtEuro(ln.repayTotal)} (20 %/trajet)` : `Débloqué dès ${ln.minFleet} navire${ln.minFleet > 1 ? 's' : ''}`}</div>
            </div>
            <button class="${unlocked ? 'btn-primary' : 'btn-secondary'}" data-loan="${ln.id}" ${unlocked ? '' : 'disabled'} style="flex:0 0 auto;padding:7px 10px;font-size:10.5px;" type="button">${unlocked ? 'Emprunter' : '🔒'}</button>
          </div>
        `;
      }).join('');
      bankCard.innerHTML = `
        <div class="card-row">
          <div class="card-title">🏦 Banque Maritime (Crédit Flotte)</div>
          <span class="badge green">0 € dette</span>
        </div>
        ${loanBtns}
      `;
      body.appendChild(bankCard);
      bankCard.querySelectorAll('[data-loan]').forEach((btn) => {
        const ln = D.BANK_LOANS.find((x) => x.id === btn.dataset.loan);
        if (!ln) return;
        btn.onclick = () => {
          if ((company.loanDebt || 0) > 0 || (company.fleet || []).length < ln.minFleet) return;
          company.cash += ln.principal;
          company.loanDebt = ln.repayTotal;
          Audio.init();
          Audio.playBell();
          showGameToast(`🏦 ${ln.label} accordé : +${fmtEuro(ln.principal)} !`, 'green');
          D.saveCompany(company);
          renderHQTop();
          renderDrawer();
        };
      });
    }

    // 3) Objectifs & Primes de Carrière (Gains Cash Instantanés!)
    const goalsCard = document.createElement('div');
    goalsCard.className = 'hq-card';
    const doneCount = claimed.length;
    const goalRows = D.CAREER_GOALS.map((g) => {
      const isClaimed = claimed.includes(g.id);
      const isReady = !isClaimed && g.check(company);
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:10px;background:${isReady ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.035)'};border:1px solid ${isReady ? 'rgba(52,211,153,0.55)' : 'rgba(255,255,255,0.08)'};opacity:${isClaimed ? '0.58' : '1'};">
          <div style="min-width:0;">
            <div style="font-size:11.5px;font-weight:800;color:#fff;">${g.icon} ${g.title}</div>
            <div style="font-size:10px;color:rgba(203,222,236,0.78);">${g.desc}</div>
          </div>
          ${isClaimed
            ? '<span class="badge green">✓ Reçu</span>'
            : (isReady
              ? `<button class="btn-emerald" data-claim-goal="${g.id}" style="flex:0 0 auto;padding:6px 9px;font-size:10.5px;" type="button">🎁 +${fmtEuro(g.reward)}</button>`
              : `<span class="badge gold">+${fmtEuro(g.reward)}</span>`)}
        </div>
      `;
    }).join('');
    goalsCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">🎯 Objectifs &amp; Primes de Carrière</div>
        <span class="badge gold">${doneCount} / ${D.CAREER_GOALS.length}</span>
      </div>
      ${goalRows}
    `;
    body.appendChild(goalsCard);
    goalsCard.querySelectorAll('[data-claim-goal]').forEach((btn) => {
      const g = D.CAREER_GOALS.find((x) => x.id === btn.dataset.claimGoal);
      if (!g) return;
      btn.onclick = () => {
        if (company.claimedGoals.includes(g.id)) return;
        company.claimedGoals.push(g.id);
        company.cash += g.reward;
        company.totalEarnings += g.reward;
        Audio.init();
        Audio.playBell();
        showGameToast(`🏆 Objectif validé : ${g.title} (+${fmtEuro(g.reward)}) !`, 'green');
        D.saveCompany(company);
        renderHQTop();
        renderDrawer();
      };
    });

    // 4) Live World Leaderboard vs 6 Competing AI Shipping Corporations!
    const lbTitle = document.createElement('div');
    lbTitle.className = 'card-sub';
    lbTitle.style.cssText = 'font-weight:800;color:#7dd3fc;text-transform:uppercase;letter-spacing:0.4px;margin:4px 2px 0;';
    lbTitle.textContent = '🌍 Classement Mondial des Armateurs';
    body.appendChild(lbTitle);

    const ranks = getRankings();
    ranks.forEach((r, idx) => {
      const card = document.createElement('div');
      card.className = 'hq-card' + (r.isPlayer ? ' highlight' : '');
      card.innerHTML = `
        <div class="card-row">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="badge ${idx === 0 ? 'gold' : ''}">#${idx + 1}</span>
            <div>
              <div class="card-title" style="color:${r.isPlayer ? '#6ee7b7' : '#fff'}">${r.name}</div>
              <div class="card-sub"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${r.color};margin-right:5px;"></span>${r.specialty} · ${r.fleetCount} navires</div>
            </div>
          </div>
          <span class="badge ${r.isPlayer ? 'green' : 'blue'}">${fmtEuro(r.val)}</span>
        </div>
      `;
      body.appendChild(card);
    });

    const resetRow = document.createElement('div');
    resetRow.style.marginTop = '4px';
    resetRow.innerHTML = `<button id="btn-reset-save" class="btn-secondary" style="width:100%;" type="button">Réinitialiser la compagnie (Nouvelle partie)</button>`;
    body.appendChild(resetRow);
    resetRow.querySelector('#btn-reset-save').onclick = () => {
      if (confirm('Recommencer une nouvelle compagnie avec 4 500 € ?')) {
        company = D.createFreshCompany();
        D.saveCompany(company);
        D.PORTS.forEach((p) => ensurePortContracts(p.id));
        renderHQTop();
        setTab('shipyard');
      }
    };
  }

  // =========================================================================
  // 4. PORT ARRIVAL MODAL (PAID PILOT AUTO 5s vs MANUAL 3D SHIP-HANDLING!)
  // =========================================================================
  function updateArrivalCountdownUI(ship) {
    const titleEl = $('arr-pilot-title');
    const fillEl = $('arr-auto-fill');
    const trackEl = $('arr-auto-track');
    if (!titleEl || !fillEl || !trackEl) return;
    if (ship && !ship.holdAtAnchor && typeof ship.arrivalAutoTimer === 'number') {
      const left = Math.max(0, ship.arrivalAutoTimer);
      titleEl.textContent = `🧑‍✈️ Payer le pilote & remorqueurs (auto ${Math.ceil(left)}s)`;
      trackEl.style.display = 'block';
      fillEl.style.width = `${Math.max(0, Math.min(100, (left / 5.0) * 100)).toFixed(1)}%`;
    } else {
      titleEl.textContent = '🧑‍✈️ Payer le pilote & remorqueurs';
      trackEl.style.display = 'none';
    }
  }

  function completeArrivalWithPilot(shipUid, isAutoTimeout = false) {
    const ship = company.fleet.find((s) => s.uid === shipUid);
    if (!ship || !ship.contract) return false;
    const c = ship.contract;
    const brokerObj = ship.managedByStaffUid
      ? (company.staff || []).find((st) => st.uid === ship.managedByStaffUid)
      : null;
    const termDisc = hasTerminal(c.to) ? 0.50 : 0;
    const disc = Math.min(0.75, (brokerObj ? (brokerObj.pilotDiscount || 0) : 0) + termDisc);
    const actualPilot = Math.round(c.pilotFee * (1 - disc));
    const net = Math.max(0, c.reward - actualPilot);
    const { cashAdded } = applyLoanRepayment(net);
    company.cash += cashAdded;
    company.totalEarnings += net;
    company.completedContracts += 1;
    recordVoyageStats(ship, c, net, actualPilot, false);
    const destPort = D.getPort(c.to);
    const destShort = destPort ? destPort.name.split('·')[0].trim() : c.to;
    if (brokerObj) {
      brokerObj.revenueGenerated = (brokerObj.revenueGenerated || 0) + net;
      brokerObj.lastAction = `${isAutoTimeout ? '⏱️' : '🧑‍✈️'} ${ship.name} amarré par pilote à ${destShort} (+${fmtEuro(net)})`;
      if (isAutoTimeout) {
        company.staffLog = [`⏱️ Auto 5s · ${ship.name} amarré par pilote & remorqueurs à ${destShort} (+${fmtEuro(net)})`, ...(company.staffLog || [])].slice(0, 6);
      }
    }
    ship.portId = c.to;
    ship.status = 'idle';
    ship.contract = null;
    ship.progress = 0;
    ship.arrivalAutoTimer = null;
    ship.holdAtAnchor = false;
    ship.trips = (ship.trips || 0) + 1;
    ship.managedByStaffUid = null;
    if (!isAutoTimeout) selectedPortId = ship.portId;
    ensurePortContracts(ship.portId, ship);
    D.saveCompany(company);

    const wasModalOpenForThis = $('arrival-modal').classList.contains('open') && pendingArrivalShipUid === shipUid;
    if (wasModalOpenForThis) {
      $('arrival-modal').classList.remove('open');
      pendingArrivalShipUid = null;
    }
    if (isAutoTimeout) {
      showGameToast(`⏱️ 5s écoulées · ${ship.name} amarré auto (pilote & remorqueurs · +${fmtEuro(net)})`, 'green');
    }
    Audio.playBell();
    if (activeScreen === 'hq') {
      renderHQTop();
      renderDrawer();
      // If another ship is waiting for arrival decision, show its modal next!
      const nextArrived = company.fleet.find((s) => s.status === 'arrived' && s.contract && !s.holdAtAnchor);
      if (nextArrived && !$('arrival-modal').classList.contains('open')) {
        openArrivalModal(nextArrived.uid);
      }
    }
    return true;
  }

  function openArrivalModal(shipUid) {
    const ship = company.fleet.find((s) => s.uid === shipUid);
    if (!ship || !ship.contract) return;
    pendingArrivalShipUid = shipUid;
    const c = ship.contract, dest = D.getPort(c.to), sc = D.getShipClass(ship.classId);
    if (!c._rolledWeather) {
      c._rolledWeather = D.rollPortWeather(dest, !!c.stormBonus);
      D.saveCompany(company);
    }
    const wx = c._rolledWeather;
    const manualBonus = Math.round(c.reward * 0.25);
    const tugs = c.tugsNeeded !== undefined ? c.tugsNeeded : (sc.tugsNeeded || 0);
    const tugsLabel = tugs > 0 ? ` + ${tugs} remorqueur${tugs > 1 ? 's' : ''}` : '';
    const brokerTag = c.brokerName ? ` · Affrété par ${c.brokerName}` : '';
    const termDisc = hasTerminal(dest.id) ? 0.50 : 0;
    const shownPilot = Math.round(c.pilotFee * (1 - termDisc));

    if ($('arr-port-photo')) $('arr-port-photo').src = D.getPortCardUrl(dest.id);
    $('arr-port-title').textContent = dest.name;
    $('arr-ship-sub').textContent = `${ship.name} (${sc.capacityLabel}) · ${c.title}${brokerTag}`;
    $('arr-reward').textContent = `+${fmtEuro(c.reward)}`;
    $('arr-weather').textContent = `${wx.icon} ${wx.label} · ${wx.windKnots} nds`;
    $('arr-manual-sub').textContent = `0 € de frais + Prime Capitaine +${fmtEuro(manualBonus)} !`;
    $('arr-pilot-sub').textContent = `Pilote${tugsLabel} auto sans risque (-${fmtEuro(shownPilot)}${termDisc > 0 ? ' · 🏢 -50%' : ''})`;
    updateArrivalCountdownUI(ship);
    $('arrival-modal').classList.add('open');
  }

  $('btn-arr-later').onclick = () => {
    const ship = company.fleet.find((s) => s.uid === pendingArrivalShipUid);
    if (ship) {
      ship.holdAtAnchor = true;
      ship.arrivalAutoTimer = null;
      D.saveCompany(company);
      showGameToast(`⚓ ${ship.name} reste au mouillage (pilote auto annulé)`, 'blue');
    }
    $('arrival-modal').classList.remove('open');
    renderHQTop();
  };

  $('btn-choose-pilot').onclick = () => {
    completeArrivalWithPilot(pendingArrivalShipUid, false);
  };

  $('btn-choose-manual').onclick = () => {
    const ship = company.fleet.find((s) => s.uid === pendingArrivalShipUid);
    if (!ship || !ship.contract) return;
    ship.arrivalAutoTimer = null;
    ship.holdAtAnchor = false;
    $('arrival-modal').classList.remove('open');
    launch3DManoeuvre(ship, ship.contract, D.getPort(ship.contract.to), false);
  };

  // =========================================================================
  // 5. 3D BRIDGE SIMULATOR LAUNCH, PRO CONTROLS & DEBRIEF
  // =========================================================================
  function launch3DManoeuvre(ship, contract, port, freePractice = false) {
    Audio.init();
    const sc = D.getShipClass(ship.classId);
    const baseTugFee = Math.max(
      350,
      Math.round((((port.pilotFee || 320) * 0.95 + (sc.tugsNeeded || 1) * 260) * Math.max(1, (sc.pilotMult || 1) * 0.72)) / 10) * 10
    );
    const tugFee = freePractice ? 0 : (hasTerminal(port.id) ? Math.round((baseTugFee * 0.55) / 10) * 10 : baseTugFee);
    activeSimMission = { shipUid: ship.uid, contract, port, freePractice, tugFee };
    activeScreen = 'sim';
    $('hq-screen').classList.remove('active');
    $('sim-screen').classList.add('active');
    $('title-hud').classList.remove('active');
    $('showroom-hud').classList.remove('active');
    $('bridge-hud').style.display = '';
    $('debrief-modal').classList.remove('open');
    $('fx-drawer').classList.remove('open');
    if ($('ppu-card')) $('ppu-card').classList.remove('show');

    // Configure Bridge Console for this Ship Class!
    $('sim-ship-name').textContent = `${ship.name} · ${sc.name}`;
    $('sim-port-name').textContent = `${port.name} · ${port.berthLabel}`;
    $('col-stbd').style.display = sc.twinScrew ? 'flex' : 'none';
    $('lbl-eng-p').textContent = sc.twinScrew ? 'BÂB' : 'MOTEUR';
    $('btn-sync').style.display = sc.twinScrew ? 'inline-block' : 'none';
    syncEngines = true;
    $('btn-sync').textContent = 'SYNC ON';
    $('btn-sync').classList.remove('off');

    // Reset 3D Harbor Assist Tugboat button & VHF order bar
    const tugBtn = $('btn-tug-assist');
    const tugOrdersEl = $('tug-orders');
    if (tugBtn) {
      tugBtn.style.display = '';
      tugBtn.classList.remove('active');
      tugBtn.textContent = tugFee > 0 ? `🚤 REMORQUEUR 3D (${fmtEuro(tugFee)})` : '🚤 REMORQUEUR D’ASSISTANCE 3D';
    }
    if (tugOrdersEl) {
      tugOrdersEl.style.display = 'none';
      tugOrdersEl.querySelectorAll('.tug-ord-btn').forEach((b) => b.classList.toggle('active', b.dataset.tug === 'auto'));
    }

    // Enable/Disable Stern Thruster buttons based on real ship equipment
    $('th-stern-l').disabled = !sc.hasSternThruster;
    $('th-stern-r').disabled = !sc.hasSternThruster;
    $('stern-th-tag').textContent = sc.hasSternThruster ? 'AR' : 'N/A';

    engine3d.stage = company.stage || 6;
    const wx = (contract && contract._rolledWeather) || D.rollPortWeather(port, !!(contract && contract.stormBonus));
    const simPort = {
      ...port,
      windKnots: wx.windKnots,
      windDir: wx.windDir,
      waveScale: wx.waveScale,
      lightingMode: wx.lightingMode,
      hasRain: wx.hasRain,
      weatherIcon: wx.icon,
      weatherLabel: wx.label,
    };
    engine3d.startDockingSession({ ship, shipClass: sc, port: simPort, contract });
    const diffLbl = (engine3d.harbor && engine3d.harbor.difficultyLabel) ? ` · ${engine3d.harbor.difficultyLabel}` : '';
    $('sim-port-name').textContent = `${port.name.split('·')[0].trim()}${diffLbl}`;
    // Adapt push/pull directional arrows to real berth side (east = quay right, west = quay left)
    if (tugOrdersEl && engine3d.harbor) {
      const isEast = engine3d.harbor.berthSide === 'east';
      const qBtn = tugOrdersEl.querySelector('[data-tug="push_quay"]');
      const oBtn = tugOrdersEl.querySelector('[data-tug="pull_off"]');
      if (qBtn) qBtn.textContent = isEast ? 'QUAI ►' : '◄ QUAI';
      if (oBtn) oBtn.textContent = isEast ? '◄ LARGE' : 'LARGE ►';
    }
    $('btn-cam').textContent = 'CAM 3D';
    syncLightingButtons();
    updateBridgeControlsUI();
    showGameToast(`${wx.icon} ${port.name.split('·')[0].trim()}${diffLbl} · ${wx.label} (${wx.windKnots} nds)`, wx.hasRain ? 'blue' : 'green');
    Audio.playHorn(sc.hornFreq, 1.3);
  }

  if ($('btn-tug-assist')) {
    $('btn-tug-assist').onclick = () => {
      if (engine3d.tugAssistActive || engine3d.boat.moored) return;
      const fee = (activeSimMission && activeSimMission.tugFee) || 0;
      if (fee > 0 && company.cash < fee) {
        showGameToast(`Trésorerie insuffisante pour appeler le remorqueur (${fmtEuro(fee)})`, 'red');
        return;
      }
      if (fee > 0) {
        company.cash -= fee;
        company.totalPilotSpent = (company.totalPilotSpent || 0) + fee;
        D.saveCompany(company);
      }
      if (engine3d.callAssistTug()) {
        $('btn-tug-assist').style.display = 'none';
        const tugOrdersEl = $('tug-orders');
        if (tugOrdersEl) {
          tugOrdersEl.style.display = 'grid';
          tugOrdersEl.querySelectorAll('.tug-ord-btn').forEach((b) => b.classList.toggle('active', b.dataset.tug === 'auto'));
        }
        showGameToast('🚤 Remorqueur actif ! Choisissez AUTO, QUAI, LARGE ou FREIN.', 'green');
      }
    };
  }

  if ($('tug-orders')) {
    const TUG_TOASTS = {
      auto: ['🚤 Remorqueur : Guidage automatique vers le quai', 'green'],
      push_quay: ['🚤 Remorqueur : Poussée franche vers le quai !', 'green'],
      pull_off: ['🚤 Remorqueur : Traction au large sur aussières !', 'blue'],
      brake: ['🚤 Remorqueur : Freinage en retenue arrière !', 'red'],
    };
    $('tug-orders').querySelectorAll('.tug-ord-btn').forEach((btn) => {
      btn.onclick = () => {
        if (!engine3d.tugAssistActive || engine3d.boat.moored) return;
        const ord = btn.dataset.tug;
        engine3d.setTugOrder(ord);
        $('tug-orders').querySelectorAll('.tug-ord-btn').forEach((b) => b.classList.toggle('active', b === btn));
        const info = TUG_TOASTS[ord];
        if (info) showGameToast(info[0], info[1]);
      };
    });
  }

  function exit3DToMap() {
    engine3d.stopSession();
    activeScreen = 'hq';
    $('title-hud').classList.remove('active');
    $('showroom-hud').classList.remove('active');
    $('bridge-hud').style.display = '';
    $('sim-screen').classList.remove('active');
    $('debrief-modal').classList.remove('open');
    $('hq-screen').classList.add('active');
    renderHQTop();
    renderDrawer();
  }

  $('btn-exit-sim').onclick = exit3DToMap;
  $('btn-deb-return').onclick = exit3DToMap;

  $('btn-quick3d').onclick = () => {
    const sh = company.fleet[0] || { uid: 'demo', classId: 'ferry', name: 'EL DJAZAÏR II (DÉMO)', liveryId: 'navy', flagId: selectedFlagId, hull: 100, portId: selectedPortId };
    launch3DManoeuvre(sh, null, D.getPort(selectedPortId), true);
  };

  // --- Camera Cycle (CAM 3D -> PASSERELLE Capitaine -> QUAI Précision -> DRONE!) ---
  $('btn-cam').onclick = () => {
    const order = ['chase', 'bridge', 'berth', 'drone'];
    const labels = { chase: 'CAM 3D', bridge: 'PASSERELLE', berth: 'QUAI', drone: 'DRONE' };
    const next = order[(order.indexOf(engine3d.cameraMode) + 1) % order.length];
    engine3d.cameraMode = next;
    if (next === 'chase')  { engine3d.orbitYaw = 0.14; engine3d.orbitPitch = 0.29; }
    if (next === 'bridge') { engine3d.orbitYaw = 0.14; engine3d.orbitPitch = 0.0; }
    $('btn-cam').textContent = labels[next];
  };

  // --- Cinematic Lighting Toggle (🌅 SOIR / ☀️ JOUR / 🌙 NUIT) ---
  $('btn-light').onclick = cycleLightingMode;

  let toastTimer = null;
  function setStage(n, showToast = true) {
    engine3d.stage = Math.max(1, Math.min(6, n));
    company.stage = engine3d.stage;
    D.saveCompany(company);
    document.querySelectorAll('#fx-drawer .fx-item').forEach((b) => b.classList.toggle('active', parseInt(b.dataset.stage, 10) === engine3d.stage));
    if (showToast && D.STAGES[engine3d.stage]) {
      const info = D.STAGES[engine3d.stage];
      $('st-title').textContent = `${engine3d.stage}/6 · ${info.title}`;
      $('st-sub').textContent = info.sub;
      $('stage-toast').classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => $('stage-toast').classList.remove('show'), 2400);
    }
  }
  document.querySelectorAll('#fx-drawer .fx-item').forEach((b) => {
    b.onclick = (e) => { e.stopPropagation(); setStage(parseInt(b.dataset.stage, 10), true); $('fx-drawer').classList.remove('open'); };
  });

  $('btn-audio').onclick = () => {
    Audio.init(); Audio.setMuted(!Audio.muted);
    $('btn-audio').textContent = Audio.muted ? 'MUET' : 'SON';
    $('btn-audio').classList.toggle('active', !Audio.muted);
  };
  $('btn-horn').onclick = () => Audio.playHorn(engine3d.shipClass.hornFreq, 1.45);

  // --- Twin Independent Telegraphs (Port & Starboard) + SYNC + STOP ---
  function thToPct(th) { return th >= 0 ? (38 + th * 56) : (38 + th * 32); }
  function pctToTh(pct) {
    let th = pct >= 38 ? (pct - 38) / 56 : (pct - 38) / 32;
    if (Math.abs(th) < 0.06) th = 0;
    return Math.max(-1, Math.min(1, th));
  }
  function paintRail(th, fillEl, knobEl) {
    const pct = thToPct(th);
    knobEl.style.bottom = `${pct}%`;
    if (th >= 0) { fillEl.classList.remove('rev'); fillEl.style.bottom = '38%'; fillEl.style.height = `${Math.max(0, pct - 38)}%`; }
    else { fillEl.classList.add('rev'); fillEl.style.bottom = `${pct}%`; fillEl.style.height = `${Math.max(0, 38 - pct)}%`; }
  }
  function updateBridgeControlsUI() {
    const b = engine3d.boat;
    paintRail(b.throttlePort, $('fill-port'), $('knob-port'));
    paintRail(b.throttleStbd, $('fill-stbd'), $('knob-stbd'));
    $('rudder-knob').style.left = `${50 + (b.rudderTarget / 35) * 44}%`;
    const rd = Math.round(b.rudderDeg);
    $('rudder-deg').textContent = rd === 0 ? '0°' : (rd < 0 ? `${Math.abs(rd)}° BÂB` : `${rd}° TRIB`);
  }

  function bindTelegraph(railEl, side) {
    let pid = null;
    const apply = (clientY) => {
      const r = railEl.getBoundingClientRect();
      const pct = Math.max(6, Math.min(94, (1 - (clientY - r.top) / r.height) * 100));
      const val = pctToTh(pct);
      const twin = engine3d.shipClass.twinScrew;
      if (!twin || syncEngines) {
        engine3d.boat.throttlePort = val;
        engine3d.boat.throttleStbd = val;
      } else if (side === 'port') {
        engine3d.boat.throttlePort = val;
      } else {
        engine3d.boat.throttleStbd = val;
      }
      updateBridgeControlsUI();
    };
    railEl.addEventListener('pointerdown', (e) => { Audio.init(); pid = e.pointerId; railEl.setPointerCapture(e.pointerId); apply(e.clientY); });
    railEl.addEventListener('pointermove', (e) => { if (e.pointerId === pid) apply(e.clientY); });
    const end = (e) => { if (e.pointerId === pid) pid = null; };
    railEl.addEventListener('pointerup', end); railEl.addEventListener('pointercancel', end);
  }
  bindTelegraph($('rail-port'), 'port');
  bindTelegraph($('rail-stbd'), 'stbd');

  $('btn-sync').onclick = () => {
    syncEngines = !syncEngines;
    $('btn-sync').textContent = syncEngines ? 'SYNC ON' : 'INDÉP.';
    $('btn-sync').classList.toggle('off', !syncEngines);
    if (syncEngines) {
      const avg = (engine3d.boat.throttlePort + engine3d.boat.throttleStbd) * 0.5;
      engine3d.boat.throttlePort = avg; engine3d.boat.throttleStbd = avg;
      updateBridgeControlsUI();
    }
  };
  $('btn-stop-all').onclick = () => {
    engine3d.boat.throttlePort = 0; engine3d.boat.throttleStbd = 0;
    updateBridgeControlsUI();
  };

  // --- Rudder Horizontal Slider (-35° .. +35°) ---
  {
    const sl = $('rudder-slider'); let pid = null;
    const apply = (clientX) => {
      const r = sl.getBoundingClientRect();
      const norm = Math.max(-1, Math.min(1, ((clientX - r.left) / r.width) * 2 - 1));
      engine3d.boat.rudderTarget = Math.abs(norm) < 0.08 ? 0 : Math.round(norm * 35);
      updateBridgeControlsUI();
    };
    sl.addEventListener('pointerdown', (e) => { Audio.init(); pid = e.pointerId; sl.setPointerCapture(e.pointerId); apply(e.clientX); });
    sl.addEventListener('pointermove', (e) => { if (e.pointerId === pid) apply(e.clientX); });
    const end = (e) => { if (e.pointerId === pid) pid = null; };
    sl.addEventListener('pointerup', end); sl.addEventListener('pointercancel', end);
  }
  $('btn-rudder-zero').onclick = () => { engine3d.boat.rudderTarget = 0; updateBridgeControlsUI(); };

  // --- Bow & Stern Thruster Hold Buttons ---
  function bindThruster(btnEl, propName, dir) {
    const start = (e) => {
      if (btnEl.disabled) return;
      e.preventDefault(); Audio.init();
      engine3d.boat[propName] = dir;
      btnEl.classList.add('active');
    };
    const stop = () => {
      if (engine3d.boat[propName] === dir) engine3d.boat[propName] = 0;
      btnEl.classList.remove('active');
    };
    btnEl.addEventListener('pointerdown', start);
    btnEl.addEventListener('pointerup', stop);
    btnEl.addEventListener('pointerleave', stop);
    btnEl.addEventListener('pointercancel', stop);
  }
  bindThruster($('th-bow-l'), 'bowThruster', -1);
  bindThruster($('th-bow-r'), 'bowThruster', 1);
  bindThruster($('th-stern-l'), 'sternThruster', -1);
  bindThruster($('th-stern-r'), 'sternThruster', 1);

  // --- Mooring Completion & Detailed Captain Pilot Debrief ---
  $('btn-moor').onclick = () => {
    const preTel = engine3d.getDockingTelemetry();
    const stats = engine3d.sessionStats || { elapsed: 0, maxImpactCmS: 0 };
    engine3d.engageMooring();
    const m = activeSimMission;
    const dmg = engine3d.boat.damageTaken;
    const grade = dmg === 0 ? 'S' : (dmg < 12 ? 'A' : 'B');

    const secTot = Math.max(1, Math.round(stats.elapsed || 0));
    const timeStr = `${Math.floor(secTot / 60)}:${String(secTot % 60).padStart(2, '0')}`;
    const impactCmS = Math.max(4, Math.min(280, Math.round(stats.maxImpactCmS || Math.abs(preTel.latSpeedCmS || 0))));
    if ($('deb-impact')) {
      $('deb-impact').textContent = `${impactCmS} cm/s`;
      $('deb-impact').style.color = impactCmS <= 30 ? '#6ee7b7' : (impactCmS <= 75 ? '#fde68a' : '#fca5a5');
    }
    if ($('deb-align')) $('deb-align').textContent = `${preTel.angleDeg}°`;
    if ($('deb-time')) $('deb-time').textContent = timeStr;

    if (m && !m.freePractice && m.contract) {
      const ship = company.fleet.find((s) => s.uid === m.shipUid);
      const sc = ship ? D.getShipClass(ship.classId) : D.SHIP_CLASSES[0];
      const c = m.contract;
      const portBonusPct = (engine3d.harbor && engine3d.harbor.bonusPct) || 0;
      const bonusRate = (grade === 'S' ? 0.25 : (grade === 'A' ? 0.15 : 0.08)) + portBonusPct;
      const captainBonus = Math.round(c.reward * bonusRate);
      const dmgCost = Math.round(dmg * (48 + (sc.capacityMult || 1) * 32));
      const net = Math.max(0, c.reward + captainBonus - dmgCost);
      const { cashAdded } = applyLoanRepayment(net);

      company.cash += cashAdded;
      company.totalEarnings += net;
      company.manualDockings += 1;
      company.completedContracts += 1;
      if (grade === 'S') company.reputation = (company.reputation || 1) + 1;
      if (ship) {
        const brokerObj = ship.managedByStaffUid
          ? (company.staff || []).find((st) => st.uid === ship.managedByStaffUid)
          : null;
        if (brokerObj) {
          brokerObj.revenueGenerated = (brokerObj.revenueGenerated || 0) + net;
          brokerObj.lastAction = `🧭 ${ship.name} amarré en 3D par le Capitaine (+${fmtEuro(net)})`;
        }
        ship.hull = Math.max(20, Math.round(engine3d.boat.hull));
        ship.portId = c.to;
        ship.status = 'idle';
        ship.contract = null;
        ship.progress = 0;
        ship.trips += 1;
        ship.managedByStaffUid = null;
      }
      recordVoyageStats(ship, c, net, 0, grade === 'S');
      selectedPortId = c.to;
      ensurePortContracts(c.to, ship || null);
      D.saveCompany(company);

      const diffTag = (engine3d.harbor && engine3d.harbor.difficulty > 1) ? ` · ${engine3d.harbor.difficultyLabel}` : '';
      $('deb-title').textContent = `Manœuvre Rang ${grade} !`;
      $('deb-sub').textContent = `${m.port.name}${diffTag}${grade === 'S' ? ' · +1 ⭐' : ''}`;
      $('deb-base').textContent = `+${fmtEuro(c.reward)}`;
      $('deb-bonus').textContent = `+${fmtEuro(captainBonus)}`;
      $('deb-dmg').textContent = dmgCost > 0 ? `-${fmtEuro(dmgCost)}` : '0 €';
      $('deb-total').textContent = fmtEuro(company.cash);
    } else {
      $('deb-title').textContent = `Entraînement Rang ${grade} !`;
      $('deb-sub').textContent = `${engine3d.port.name} · Navire amarré proprement au quai`;
      $('deb-base').textContent = 'Mode libre';
      $('deb-bonus').textContent = impactCmS <= 30 ? 'Douceur Pro !' : 'Parfait !';
      $('deb-dmg').textContent = `${Math.round(dmg)} %`;
      $('deb-total').textContent = fmtEuro(company.cash);
    }
    setTimeout(() => $('debrief-modal').classList.add('open'), 750);
  };

  // --- Initialize Live Scrolling Gyrocompass Tape (3 seamless 360° cycles, 2px per degree) ---
  {
    const tape = $('compass-tape');
    if (tape) {
      const CARD = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      let html = '';
      for (let rep = 0; rep < 3; rep++) {
        for (let deg = 0; deg < 360; deg += 15) {
          const lbl = CARD[deg] || (deg % 30 === 0 ? String(deg).padStart(3, '0') : '·');
          html += `<span class="cmp-tick${CARD[deg] ? ' card' : ''}">${lbl}</span>`;
        }
      }
      tape.innerHTML = html;
    }
  }

  // --- Live 3D Bridge Telemetry, Gyrocompass, Tablette Pilote PPU, Rudder Dial & Mini-Radar ---
  const radarCtx = $('radar').getContext('2d');
  const ppuCanvas = $('ppu-canvas');
  const ppuCtx = ppuCanvas ? ppuCanvas.getContext('2d') : null;

  function renderPilotPPU(t, b) {
    const card = $('ppu-card');
    if (!card || !ppuCtx) return;
    const showPPU = !b.moored && (t.distToBerth < 68 || engine3d.cameraMode === 'berth');
    card.classList.toggle('show', showPPU);
    if (!showPPU) return;

    const isEast = t.berthSide === 'east';
    if ($('ppu-side')) $('ppu-side').textContent = isEast ? 'QUAI TRIB' : 'QUAI BÂB';
    const bowEl = $('ppu-bow'), stnEl = $('ppu-stern'), latEl = $('ppu-lat');
    if (bowEl) {
      bowEl.textContent = `AV ${t.bowDistQuay.toFixed(1)}m`;
      bowEl.className = 'ppu-pill ' + (t.bowDistQuay < 4.5 ? 'ok' : (t.bowDistQuay < 12 ? 'warn' : ''));
    }
    if (stnEl) {
      stnEl.textContent = `AR ${t.sternDistQuay.toFixed(1)}m`;
      stnEl.className = 'ppu-pill ' + (t.sternDistQuay < 4.5 ? 'ok' : (t.sternDistQuay < 12 ? 'warn' : ''));
    }
    if (latEl) {
      const absLat = Math.abs(t.latSpeedCmS || 0);
      const arrow = t.latSpeedCmS > 4 ? '→ QUAI' : (t.latSpeedCmS < -4 ? '← LARGE' : 'STABLE');
      latEl.textContent = `LAT ${absLat} cm/s · ${arrow}`;
      latEl.className = 'ppu-pill ppu-lat ' + (absLat <= 28 ? 'ok' : (absLat <= 65 ? 'warn' : 'bad'));
    }

    // Draw crisp top-down maritime PPU schematic (Concrete Quay Wall + Fenders + Target Berth + Live Hull!)
    const W = ppuCanvas.width, H = ppuCanvas.height;
    ppuCtx.clearRect(0, 0, W, H);
    ppuCtx.fillStyle = '#061929';
    ppuCtx.fillRect(0, 0, W, H);

    // Subtle metric grid (every 10m)
    ppuCtx.strokeStyle = 'rgba(125,211,252,0.08)';
    ppuCtx.lineWidth = 1;
    for (let x = 24; x < W; x += 28) { ppuCtx.beginPath(); ppuCtx.moveTo(x, 0); ppuCtx.lineTo(x, H); ppuCtx.stroke(); }
    for (let y = 20; y < H; y += 28) { ppuCtx.beginPath(); ppuCtx.moveTo(0, y); ppuCtx.lineTo(W, y); ppuCtx.stroke(); }

    const quayPx = isEast ? W - 24 : 24;
    // Quay concrete slab
    ppuCtx.fillStyle = '#3c4957';
    ppuCtx.fillRect(isEast ? quayPx : 0, 0, 24, H);
    ppuCtx.strokeStyle = '#fbbf24';
    ppuCtx.lineWidth = 2;
    ppuCtx.beginPath(); ppuCtx.moveTo(quayPx, 0); ppuCtx.lineTo(quayPx, H); ppuCtx.stroke();

    // Target berth green highlight band
    ppuCtx.fillStyle = t.ready ? 'rgba(42,255,106,0.32)' : 'rgba(16,185,129,0.18)';
    ppuCtx.fillRect(isEast ? quayPx - 28 : quayPx, H * 0.18, 28, H * 0.64);
    ppuCtx.strokeStyle = t.ready ? '#4ade80' : '#10b981';
    ppuCtx.lineWidth = 1.5;
    ppuCtx.strokeRect(isEast ? quayPx - 28 : quayPx, H * 0.18, 28, H * 0.64);

    // Map ship relative position into PPU view
    const scale = 3.2; // px per meter
    const sc = engine3d.shipClass;
    const clampedDist = Math.min(34, t.distQuay + sc.beam * 0.5);
    const sx = isEast ? (quayPx - clampedDist * scale) : (quayPx + clampedDist * scale);
    const sy = H * 0.5 + Math.max(-52, Math.min(52, t.alongOffsetM * 1.4));
    const drawL = Math.max(26, Math.min(68, sc.length * 1.9));
    const drawB = Math.max(10, Math.min(20, sc.beam * 2.2));

    ppuCtx.save();
    ppuCtx.translate(sx, sy);
    ppuCtx.rotate(-b.yaw);
    ppuCtx.fillStyle = t.ready ? '#34d399' : '#38bdf8';
    ppuCtx.strokeStyle = '#f8fafc';
    ppuCtx.lineWidth = 1.8;
    ppuCtx.beginPath();
    ppuCtx.moveTo(0, -drawL * 0.52); // sharp bow
    ppuCtx.quadraticCurveTo(drawB * 0.52, -drawL * 0.25, drawB * 0.48, drawL * 0.45);
    ppuCtx.lineTo(-drawB * 0.48, drawL * 0.45);
    ppuCtx.quadraticCurveTo(-drawB * 0.52, -drawL * 0.25, 0, -drawL * 0.52);
    ppuCtx.closePath();
    ppuCtx.fill();
    ppuCtx.stroke();
    ppuCtx.restore();
  }

  function updateBridgeHUD() {
    const b = engine3d.boat, t = engine3d.getDockingTelemetry(), port = engine3d.port;
    $('spd-big').textContent = Math.abs(t.surgeKnots) < 0.15 ? '0.0' : t.surgeKnots.toFixed(1);
    $('spd-big').className = 'spd-big' + (t.surgeKnots < -0.2 ? ' rev' : '');
    $('sway-lbl').textContent = `DÉRIVE ${Math.abs(t.swayKnots).toFixed(1)} nds`;
    const wxIco = (port && port.weatherIcon) || '☀️';
    $('sim-wind-row').innerHTML = `<span>${wxIco} VENT ${port.windKnots} nds</span><span>QUAI ${t.distToBerth} m</span>`;
    $('sim-hull-fill').style.width = `${Math.max(0, Math.min(100, b.hull))}%`;
    const rd = Math.round(b.rudderDeg);
    $('rudder-deg').textContent = rd === 0 ? '0°' : (rd < 0 ? `${Math.abs(rd)}° BÂB` : `${rd}° TRIB`);
    renderPilotPPU(t, b);

    // Rotate SVG Rudder Angle Dial Needle (-62° .. +62° across semicircular arc)
    const rNeedle = $('rudder-needle');
    if (rNeedle) {
      const visualAngle = (b.rudderDeg / 35) * 62;
      rNeedle.setAttribute('transform', `rotate(${visualAngle.toFixed(1)} 60 23)`);
    }

    // Update Live Scrolling Gyrocompass Tape & Digital Heading (000°–359°)
    const hdgDeg = (((-b.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const hdgEl = $('compass-hdg');
    const tapeEl = $('compass-tape');
    const wrapEl = $('compass-wrap');
    if (hdgEl) hdgEl.textContent = `${String(Math.round(hdgDeg) % 360).padStart(3, '0')}°`;
    if (tapeEl && wrapEl) {
      const halfW = (wrapEl.clientWidth || 196) * 0.5;
      // Middle cycle starts at 720px; each 15° tick is 30px (2px/deg), tick center is +15px
      const offsetX = halfW - (720 + hdgDeg * 2 + 15);
      tapeEl.style.transform = `translate3d(${offsetX.toFixed(1)}px, 0, 0)`;
    }

    // Live Nav Guidance Pill (always tells the captain where the green zone is!)
    const ng = $('nav-guide-pill');
    if (ng) {
      if (b.moored) {
        ng.textContent = '⚓ NAVIRE AMARRÉ AU QUAI !';
        ng.style.borderColor = 'rgba(52,211,153,0.85)';
        ng.style.color = '#6ee7b7';
      } else if (t.ready) {
        ng.textContent = '✅ DANS LA ZONE VERTE · Appuyez sur LANCER LES AMARRES !';
        ng.style.borderColor = 'rgba(42,255,106,0.9)';
        ng.style.color = '#5cff8d';
      } else if (t.nearZone) {
        const hint = t.speedKnots > 2.8 ? 'Ralentir < 2.8 nds' : (t.angleDeg > 22 ? 'Aligner parallèle au quai' : 'Approcher du quai');
        ng.textContent = `🟡 ZONE D’AMARRAGE · ${hint} (${t.distQuay.toFixed(1)} m)`;
        ng.style.borderColor = 'rgba(251,191,36,0.85)';
        ng.style.color = '#fde68a';
      } else {
        const sideHint = engine3d.harbor.berthSide === 'east' ? 'quai à tribord (droite)' : 'quai à bâbord (gauche)';
        ng.textContent = `🟢 ZONE VERTE (${t.distToBerth} m) · ${sideHint}`;
        ng.style.borderColor = 'rgba(38,255,154,0.55)';
        ng.style.color = '#7bffc4';
      }
    }

    // Docking alignment panel
    const dp = $('dock-panel');
    if (t.nearZone && !b.moored) {
      dp.classList.add('visible');
      const dEl = $('dm-dist'), aEl = $('dm-ang'), sEl = $('dm-spd');
      dEl.textContent = `QUAI ${t.distQuay.toFixed(1)}m`;
      dEl.className = 'dock-metric ' + (t.distQuay < 6.8 ? 'ok' : 'warn');
      aEl.textContent = `ANGLE ${t.angleDeg}°`;
      aEl.className = 'dock-metric ' + (t.angleDeg <= 22 ? 'ok' : 'warn');
      sEl.textContent = `VIT ${t.speedKnots.toFixed(1)} nds`;
      sEl.className = 'dock-metric ' + (t.speedKnots <= 2.8 ? 'ok' : 'warn');
      $('btn-moor').classList.toggle('ready', t.ready);
    } else {
      dp.classList.remove('visible');
    }

    // Draw Mini-Radar (Boat-up + Live Wind Direction Vector Arrow!)
    const ctx = radarCtx, W = 124, C = 62, R = 56, range = 175;
    ctx.clearRect(0, 0, W, W);
    ctx.strokeStyle = 'rgba(110,220,195,0.22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(C, C, R * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(C, C, R, 0, Math.PI * 2); ctx.stroke();
    const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
    const toR = (wx, wz) => { const dx = wx - b.x, dz = wz - b.z; return [C + ((dx * cy - dz * sy) / range) * R, C + ((dx * sy + dz * cy) / range) * R]; };

    // Live Wind Direction Arrow on Mini-Radar Perimeter (Cyan arrow pointing where wind pushes!)
    const wDir = Number.isFinite(port.windDir) ? port.windDir : 1.15;
    const wx = Math.sin(wDir), wz = Math.cos(wDir);
    const wrx = wx * cy - wz * sy;
    const wrz = wx * sy + wz * cy;
    const wAng = Math.atan2(wrz, wrx);
    ctx.save();
    ctx.translate(C + Math.cos(wAng + Math.PI) * (R - 5), C + Math.sin(wAng + Math.PI) * (R - 5));
    ctx.rotate(wAng);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(-3, -4); ctx.lineTo(-1, 0); ctx.lineTo(-3, 4);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // Exact Harbor Stone Quays, Breakwaters, Inner Moles, Chicane Piers & Lock Walls on Radar!
    for (const box of engine3d.harbor.colliders) {
      const p1 = toR(box.minX, box.minZ);
      const p2 = toR(box.maxX, box.minZ);
      const p3 = toR(box.maxX, box.maxZ);
      const p4 = toR(box.minX, box.maxZ);
      ctx.fillStyle = box.kind === 'mole' || box.kind === 'lock'
        ? 'rgba(251,191,36,0.52)'
        : 'rgba(148,163,184,0.68)';
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.lineTo(p4[0], p4[1]);
      ctx.closePath();
      ctx.fill();
    }
    // Buoys
    for (const bu of engine3d.buoys) {
      const [bx, by] = toR(bu.x, bu.z);
      ctx.fillStyle = bu.isPort ? '#ff4d42' : '#34d399';
      ctx.beginPath(); ctx.arc(bx, by, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    // Dashed green multi-waypoint guide path & glowing green berth rectangle on radar!
    const [hx, hy] = toR(engine3d.harbor.berthX, engine3d.harbor.berthZ);
    ctx.save();
    ctx.strokeStyle = 'rgba(38,255,154,0.68)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const wps = engine3d.harbor.waypointsWorld;
    if (wps && wps.length >= 2) {
      let started = false;
      for (const [wx, wz] of wps) {
        if (wz < b.z + 18) {
          const [rxp, ryp] = toR(wx, wz);
          if (!started) { ctx.moveTo(C, C); ctx.lineTo(rxp, ryp); started = true; }
          else ctx.lineTo(rxp, ryp);
        }
      }
      if (!started) { ctx.moveTo(C, C); ctx.lineTo(hx, hy); }
    } else {
      ctx.moveTo(C, C); ctx.lineTo(hx, hy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(38,255,154,0.35)';
    ctx.strokeStyle = '#26ff9a';
    ctx.lineWidth = 1.8;
    ctx.fillRect(hx - 6, hy - 9, 12, 18);
    ctx.strokeRect(hx - 6, hy - 9, 12, 18);
    ctx.restore();

    // RIPAM Live Traffic Ship (amber vessel triangle + CPA alert halo)
    if (engine3d.trafficAI) {
      const tai = engine3d.trafficAI;
      const [tx, ty] = toR(tai.x, tai.z);
      if (Math.hypot(tx - C, ty - C) <= R + 3) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(-(tai.yaw - b.yaw));
        const isWarn = tai.mode === 'danger';
        ctx.fillStyle = isWarn ? '#f87171' : '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(0, -5.5); ctx.lineTo(3.5, 4); ctx.lineTo(-3.5, 4);
        ctx.closePath(); ctx.fill();
        if (isWarn || tai.mode === 'yield') {
          ctx.strokeStyle = isWarn ? 'rgba(248,113,113,0.9)' : 'rgba(56,189,248,0.85)';
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }
    // RIPAM Pilot Launch (cyan blip with white ring)
    if (engine3d.pilotAI) {
      const [px, py] = toR(engine3d.pilotAI.x, engine3d.pilotAI.z);
      if (Math.hypot(px - C, py - C) <= R + 2) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    // Active Assist Tugboat (bright gold blip)
    if (engine3d.tugAssistActive && engine3d.tugWorld && engine3d.tugWorld.init) {
      const [gx, gy] = toR(engine3d.tugWorld.x, engine3d.tugWorld.z);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(gx, gy, 3.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#09131c';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Boat triangle
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(C, C - 7); ctx.lineTo(C + 4.5, C + 5); ctx.lineTo(C - 4.5, C + 5); ctx.closePath(); ctx.fill();
  }

  // --- HQ Buttons & Keyboard Shortcuts ---
  document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('btn-collapse').onclick = () => {
    const d = $('hq-drawer'); d.classList.toggle('collapsed');
    $('btn-collapse').textContent = d.classList.contains('collapsed') ? '▴' : '▾';
  };
  $('btn-map-layer').onclick = () => {
    company.mapLayer = (company.mapLayer === 'nautical') ? 'satellite' : 'nautical';
    worldMap.setLayer(company.mapLayer);
    $('btn-map-layer').textContent = company.mapLayer === 'nautical' ? '🗺️' : '🛰️';
    D.saveCompany(company);
  };
  $('hq-company-btn').onclick = () => {
    const next = prompt('Nom de votre compagnie maritime :', company.companyName);
    if (next && next.trim()) {
      company.companyName = next.trim().toUpperCase().slice(0, 26);
      D.saveCompany(company);
      renderHQTop();
      if (activeTab === 'rivals') renderDrawer();
    }
  };
  $('btn-zoom-in').onclick = () => worldMap.zoomBy(1.25);
  $('btn-zoom-out').onclick = () => worldMap.zoomBy(0.80);
  $('btn-speed').onclick = () => {
    const cycle = [1, 3, 10];
    company.timeScale = cycle[(cycle.indexOf(company.timeScale) + 1) % cycle.length];
    $('btn-speed').textContent = `${company.timeScale}×`;
    D.saveCompany(company);
  };

  window.addEventListener('keydown', (e) => {
    if (activeScreen !== 'sim') return;
    const b = engine3d.boat;
    if (e.key >= '1' && e.key <= '6') setStage(parseInt(e.key, 10), true);
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { b.throttlePort = Math.min(1, b.throttlePort + 0.12); b.throttleStbd = Math.min(1, b.throttleStbd + 0.12); updateBridgeControlsUI(); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { b.throttlePort = Math.max(-1, b.throttlePort - 0.12); b.throttleStbd = Math.max(-1, b.throttleStbd - 0.12); updateBridgeControlsUI(); }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { b.rudderTarget = Math.max(-35, b.rudderTarget - 7); updateBridgeControlsUI(); }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { b.rudderTarget = Math.min(35, b.rudderTarget + 7); updateBridgeControlsUI(); }
    if (e.code === 'KeyQ') b.bowThruster = -1;
    if (e.code === 'KeyE') b.bowThruster = 1;
    if (e.code === 'KeyX') { b.throttlePort = 0; b.throttleStbd = 0; updateBridgeControlsUI(); }
    if (e.code === 'KeyC') $('btn-cam').click();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyQ' || e.code === 'KeyE') engine3d.boat.bowThruster = 0;
  });

  // =========================================================================
  // 5B. FULLSCREEN LANDSCAPE LOCK & AAA 3D TITLE SCREEN CONTROLLER
  // =========================================================================
  async function enterFullscreenLandscape(toggleIfActive = false) {
    try {
      const docEl = document.documentElement;
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      if (isFs && toggleIfActive) {
        if (document.exitFullscreen) await document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        return;
      }
      if (!isFs) {
        if (docEl.requestFullscreen) await docEl.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
        else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
      }
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape').catch(() => {});
      }
    } catch (_) {}
  }

  ['btn-fs-title', 'btn-fs-hq', 'btn-fs-sim', 'btn-fs-sr'].forEach((id) => {
    if ($(id)) $(id).onclick = () => enterFullscreenLandscape(true);
  });
  if ($('rotate-nudge')) {
    $('rotate-nudge').onclick = () => enterFullscreenLandscape(false);
  }

  const QUICK_TITLE_PORTS = ['marseille', 'alger', 'lehavre', 'santos', 'dubai', 'tokyo'];

  function renderTitleQuickPorts() {
    const row = $('title-quick-ports');
    if (!row) return;
    row.innerHTML = '';
    for (const pid of QUICK_TITLE_PORTS) {
      const p = D.getPort(pid);
      if (!p) continue;
      const shortName = p.name.split('·')[0].trim();
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'qport-btn' + (selectedPortId === pid ? ' active' : '');
      b.textContent = shortName;
      b.onclick = () => {
        selectedPortId = pid;
        if ($('title-quick-sub')) $('title-quick-sub').textContent = `Passerelle immédiate · ${shortName}`;
        renderTitleQuickPorts();
      };
      row.appendChild(b);
    }
    const curP = D.getPort(selectedPortId);
    if ($('title-quick-sub') && curP) {
      $('title-quick-sub').textContent = `Passerelle immédiate · ${curP.name.split('·')[0].trim()}`;
    }
  }

  function updateTitleShowcaseShip() {
    const sc = D.SHIP_CLASSES[titleShowcaseIdx] || D.SHIP_CLASSES[6] || D.SHIP_CLASSES[0];
    const ownedMatch = company.fleet.find((s) => s.classId === sc.id);
    const liv = ownedMatch ? ownedMatch.liveryId : (sc.id === 'tanker' ? 'obsidian' : (sc.id === 'bulker' ? 'crimson' : 'navy'));
    const shipName = ownedMatch ? ownedMatch.name : sc.defaultShipName;
    if ($('title-ship-label')) {
      $('title-ship-label').textContent = `⚓ ${shipName} · ${sc.realLengthM || sc.length} m`;
    }
    engine3d.stage = 6;
    engine3d.startTitleShowcase({ shipClass: sc, liveryId: liv, shipName });
    syncLightingButtons();
  }

  function openTitleScreen() {
    activeScreen = 'title';
    $('hq-screen').classList.remove('active');
    $('sim-screen').classList.add('active');
    $('bridge-hud').style.display = 'none';
    $('showroom-hud').classList.remove('active');
    $('debrief-modal').classList.remove('open');
    $('arrival-modal').classList.remove('open');
    $('title-hud').classList.add('active');

    // Refresh Captain Profile card on Title Screen
    const ranks = getRankings();
    const myRank = ranks.findIndex((r) => r.isPlayer) + 1;
    if ($('tp-company')) $('tp-company').textContent = company.companyName;
    if ($('tp-cash')) $('tp-cash').textContent = fmtEuro(company.cash);
    if ($('tp-fleet')) $('tp-fleet').textContent = `${company.fleet.length} navire${company.fleet.length > 1 ? 's' : ''}`;
    if ($('tp-rank')) $('tp-rank').textContent = `#${myRank} / ${ranks.length}`;
    if ($('title-play-lbl')) {
      $('title-play-lbl').textContent = company.fleet.length > 0 ? '▶ CONTINUER LA CARRIÈRE' : '▶ COMMENCER LA CARRIÈRE';
    }

    // Showcase player's largest ship if owned, otherwise flagship Car-Ferry / Container
    if (company.fleet.length > 0) {
      let bestIdx = 0, bestLen = 0;
      for (const s of company.fleet) {
        const idx = D.SHIP_CLASSES.findIndex((c) => c.id === s.classId);
        const len = idx >= 0 ? (D.SHIP_CLASSES[idx].realLengthM || 0) : 0;
        if (len >= bestLen && idx >= 0) { bestLen = len; bestIdx = idx; }
      }
      titleShowcaseIdx = bestIdx;
    }

    renderTitleQuickPorts();
    updateTitleShowcaseShip();
  }

  if ($('btn-title-ship-prev')) {
    $('btn-title-ship-prev').onclick = () => {
      titleShowcaseIdx = (titleShowcaseIdx - 1 + D.SHIP_CLASSES.length) % D.SHIP_CLASSES.length;
      updateTitleShowcaseShip();
    };
  }
  if ($('btn-title-ship-next')) {
    $('btn-title-ship-next').onclick = () => {
      titleShowcaseIdx = (titleShowcaseIdx + 1) % D.SHIP_CLASSES.length;
      updateTitleShowcaseShip();
    };
  }
  if ($('btn-title-light')) $('btn-title-light').onclick = cycleLightingMode;
  if ($('btn-title-audio')) {
    $('btn-title-audio').onclick = () => {
      Audio.init();
      const on = Audio.toggleMute ? !Audio.toggleMute() : true;
      $('btn-title-audio').textContent = on ? '🔊' : '🔇';
    };
  }
  if ($('btn-title-play')) {
    $('btn-title-play').onclick = () => {
      Audio.init();
      enterFullscreenLandscape(false);
      exit3DToMap();
    };
  }
  if ($('btn-title-hangar')) {
    $('btn-title-hangar').onclick = () => {
      Audio.init();
      enterFullscreenLandscape(false);
      open3DShowroom(titleShowcaseIdx);
    };
  }
  if ($('btn-title-quick')) {
    $('btn-title-quick').onclick = () => {
      Audio.init();
      enterFullscreenLandscape(false);
      const sc = D.SHIP_CLASSES[titleShowcaseIdx] || D.SHIP_CLASSES[6];
      const sh = company.fleet[0] || { uid: 'demo', classId: sc.id, name: `${sc.defaultShipName} (DÉMO)`, liveryId: 'navy', hull: 100, portId: selectedPortId };
      launch3DManoeuvre(sh, null, D.getPort(selectedPortId), true);
    };
  }
  if ($('btn-hq-hangar')) $('btn-hq-hangar').onclick = () => open3DShowroom(0);
  if ($('btn-hq-home')) $('btn-hq-home').onclick = openTitleScreen;
  if ($('btn-sim-home')) $('btn-sim-home').onclick = openTitleScreen;
  if ($('btn-sr-home')) $('btn-sr-home').onclick = openTitleScreen;

  // Expose helper for debugging
  window.__CAP_ARMATEUR__ = { company, engine3d, launch3DManoeuvre, openTitleScreen, open3DShowroom, openWorkshopModal, exit3DToMap, setTab };

  // =========================================================================
  // 6. BOOT & MAIN ANIMATION LOOP
  // =========================================================================
  setStage(company.stage || 6, false);
  renderHQTop();
  setTab(activeTab);
  openTitleScreen();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
    lastTs = now;

    // World economy & AI rivals ALWAYS run live!
    tickWorld(dt);

    if (activeScreen === 'hq') {
      worldMap.render(company, dt);
      uiRefreshAcc += dt;
      if (uiRefreshAcc > 0.65) {
        uiRefreshAcc = 0;
        renderHQTop();
        if (activeTab === 'fleet' && company.fleet.some((s) => s.status === 'sailing')) renderDrawer();
        if ($('workshop-modal') && $('workshop-modal').classList.contains('open') && activeWorkshopTab === 'auctions') {
          renderWorkshopModal();
        }
      }
    } else if (activeScreen === 'sim') {
      engine3d.update(dt);
      engine3d.render();
      updateBridgeHUD();
    } else if (activeScreen === 'showroom' || activeScreen === 'title') {
      engine3d.update(dt);
      engine3d.render();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
