import React, { useEffect, useState } from 'react';
import {
  ConsumptionInterval,
  FUEL_LABELS,
  RefuelEntry,
  Vehicle,
} from '../types';
import { sortEntriesChronologically } from '../services/fuelCalculator';
import { ChevronRightIcon, HistoryIcon, TrashIcon } from './Icons';

const DEFAULT_VISIBLE_COUNT = 5;

interface HistoryListProps {
  vehicle: Vehicle | null;
  entries: RefuelEntry[];
  intervals: ConsumptionInterval[];
  onSelectEntry: (entry: RefuelEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  title?: string;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  vehicle,
  entries,
  intervals,
  onSelectEntry,
  onDeleteEntry,
  title = 'Últimos Abastecimentos',
}) => {
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    setShowAll(false);
  }, [vehicle?.id]);

  if (!vehicle) {
    return null;
  }

  const orderedDesc = sortEntriesChronologically(
    entries.filter((e) => e.vehicleId === vehicle.id)
  ).reverse();

  const hasMore = orderedDesc.length > DEFAULT_VISIBLE_COUNT;
  const visibleEntries = showAll
    ? orderedDesc
    : orderedDesc.slice(0, DEFAULT_VISIBLE_COUNT);

  const intervalByToEntry = new Map<string, ConsumptionInterval>();
  for (const interval of intervals) {
    intervalByToEntry.set(interval.toEntryId, interval);
  }

  return (
    <section className="card">
      <div className="card-header">
        <div className="inline-icon-row">
          <HistoryIcon size={18} />
          <div>
            <h2>{title}</h2>
            <span className="subtitle tabular">
              {orderedDesc.length} registro(s)
            </span>
          </div>
        </div>
      </div>

      {orderedDesc.length === 0 ? (
        <p className="muted-sm">
          Nenhum abastecimento registrado ainda. Toque em "+ Abastecer" abaixo para começar.
        </p>
      ) : (
        <>
          <div className="history-list">
            {visibleEntries.map((entry) => {
            const interval = intervalByToEntry.get(entry.id);
            const fuelShort = FUEL_LABELS[entry.fuelType].split(' ')[0];
            const intervalFuelShort = interval
              ? FUEL_LABELS[interval.fuelType].split(' ')[0]
              : fuelShort;

            return (
              <div
                key={entry.id}
                className="history-item history-row history-row-clickable"
                role="button"
                tabIndex={0}
                onClick={() => onSelectEntry(entry)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectEntry(entry);
                  }
                }}
                aria-label={`Ver detalhes do abastecimento de ${new Date(
                  entry.date
                ).toLocaleDateString('pt-BR')}`}
              >
                <div className="history-col-left">
                  <div className="inline-icon-row">
                    <span
                      className={`badge ${
                        entry.fuelType === 'GASOLINE' ? 'badge-gas' : 'badge-eth'
                      }`}
                    >
                      {fuelShort}
                    </span>
                    <span className="muted-sm tabular">
                      {new Date(entry.date).toLocaleDateString('pt-BR')}
                    </span>
                    {interval?.isMixedTank && (
                      <span className="badge badge-warn">Misto</span>
                    )}
                  </div>
                  <div className="history-amount tabular">
                    <strong>R$ {entry.totalCost.toFixed(2)}</strong>
                    <span className="muted-sm"> · {entry.liters.toFixed(1)} L</span>
                  </div>
                  <span className="history-submeta tabular">
                    {entry.odometerKm.toLocaleString('pt-BR')} km
                    {entry.station ? ` · ${entry.station}` : ''}
                  </span>
                </div>

                <div className="history-col-right">
                  {interval ? (
                    interval.isValid ? (
                      <div className="history-kpi">
                        <strong className="history-kml tabular">
                          {interval.kmPerLiter.toFixed(1)} km/L
                        </strong>
                        <span className="muted-sm tabular">
                          +{interval.distanceKm.toFixed(0)} km
                          {interval.fuelType !== entry.fuelType
                            ? ` (${intervalFuelShort})`
                            : ''}
                        </span>
                      </div>
                    ) : (
                      <div className="history-kpi">
                        <span className="warn-inline">Trecho inválido</span>
                      </div>
                    )
                  ) : (
                    <div className="history-kpi">
                      <strong className="history-odo tabular">
                        {entry.odometerKm.toLocaleString('pt-BR')} km
                      </strong>
                      <span className="muted-sm">Início</span>
                    </div>
                  )}

                  <ChevronRightIcon size={15} className="history-chevron" />

                  <button
                    type="button"
                    className="icon-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteEntry(entry.id);
                    }}
                    aria-label="Excluir abastecimento"
                    title="Excluir abastecimento"
                  >
                    <TrashIcon size={15} />
                  </button>
                </div>
              </div>
            );
          })}
          </div>
          {hasMore && (
            <button
              type="button"
              className="show-more-btn"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? 'Mostrar menos'
                : `Ver mais (${orderedDesc.length - DEFAULT_VISIBLE_COUNT})`}
            </button>
          )}
        </>
      )}
    </section>
  );
};
