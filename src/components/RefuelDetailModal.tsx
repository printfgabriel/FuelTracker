import React, { useState } from 'react';
import {
  ConsumptionInterval,
  FUEL_LABELS,
  RefuelEntry,
  Vehicle,
} from '../types';
import { estimateTankVolumeFromBars, roundTo } from '../services/fuelCalculator';
import { CloseIcon, FuelPumpIcon, TrashIcon } from './Icons';

interface RefuelDetailModalProps {
  vehicle: Vehicle;
  entry: RefuelEntry;
  interval?: ConsumptionInterval;
  onEdit: (entry: RefuelEntry) => void;
  onDelete: (entryId: string) => void;
  onClose: () => void;
}

function formatDateTimePtBr(rawDate: string): string {
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return rawDate;
  }
  return parsed.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RefuelDetailModal: React.FC<RefuelDetailModalProps> = ({
  vehicle,
  entry,
  interval,
  onEdit,
  onDelete,
  onClose,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fuelShort = FUEL_LABELS[entry.fuelType].split(' ')[0];
  const beforeL = estimateTankVolumeFromBars(entry.barsBefore, vehicle);
  const afterL = entry.fullTank
    ? vehicle.tankCapacityLiters
    : roundTo(Math.min(vehicle.tankCapacityLiters, beforeL + entry.liters), 1);

  const handleDeleteClick = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDelete(entry.id);
    onClose();
  };

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Detalhes do Abastecimento"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel form-card">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div className="sheet-title-wrap">
            <span className="sheet-icon-badge">
              <FuelPumpIcon size={18} />
            </span>
            <div>
              <div className="inline-icon-row">
                <h2>Abastecimento</h2>
                <span
                  className={`badge ${
                    entry.fuelType === 'GASOLINE' ? 'badge-gas' : 'badge-eth'
                  }`}
                >
                  {fuelShort}
                </span>
              </div>
              <span className="subtitle tabular">
                {formatDateTimePtBr(entry.date)} · {vehicle.nickname}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Fechar detalhes"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="detail-grid">
          <div className="detail-tile">
            <span className="detail-label">Odômetro</span>
            <strong className="detail-value tabular">
              {entry.odometerKm.toLocaleString('pt-BR')} km
            </strong>
          </div>
          <div className="detail-tile">
            <span className="detail-label">Total Pago</span>
            <strong className="detail-value tabular">
              R$ {entry.totalCost.toFixed(2)}
            </strong>
          </div>
          <div className="detail-tile">
            <span className="detail-label">Preço / Litro</span>
            <strong className="detail-value tabular">
              R$ {entry.pricePerLiter.toFixed(3)}
            </strong>
          </div>
          <div className="detail-tile">
            <span className="detail-label">Volume Abastecido</span>
            <strong className="detail-value tabular">
              {entry.liters.toFixed(2)} L
            </strong>
          </div>
        </div>

        <div className="detail-section">
          <div className="detail-row">
            <span className="muted-sm">Palitinhos antes</span>
            <strong className="tabular">
              {entry.barsBefore} / {vehicle.gaugeSegments} (~{beforeL.toFixed(1)} L → ~
              {afterL.toFixed(1)} L)
            </strong>
          </div>
          <div className="detail-row">
            <span className="muted-sm">Tipo de enchimento</span>
            <strong>{entry.fullTank ? 'Tanque cheio (automático)' : 'Parcial'}</strong>
          </div>
          {entry.station && (
            <div className="detail-row">
              <span className="muted-sm">Posto / Obs.</span>
              <strong>{entry.station}</strong>
            </div>
          )}
          {entry.notes && (
            <div className="detail-row">
              <span className="muted-sm">Notas</span>
              <strong>{entry.notes}</strong>
            </div>
          )}
        </div>

        {interval && (
          <div className="detail-section">
            <div className="detail-row">
              <span className="muted-sm">Consumo do trecho</span>
              {interval.isValid ? (
                <strong className="tabular">
                  {interval.kmPerLiter.toFixed(2)} km/L
                  {interval.uncertaintyLiters > 0 && (
                    <span className="muted-sm">
                      {' '}
                      ({interval.kmPerLiterMin.toFixed(1)}–{interval.kmPerLiterMax.toFixed(1)})
                    </span>
                  )}
                </strong>
              ) : (
                <span className="warn-inline">
                  Trecho inválido{interval.invalidReason ? `: ${interval.invalidReason}` : ''}
                </span>
              )}
            </div>
            {interval.isValid && (
              <>
                <div className="detail-row">
                  <span className="muted-sm">Distância / Consumido</span>
                  <strong className="tabular">
                    +{interval.distanceKm.toFixed(0)} km · {interval.fuelConsumedLiters.toFixed(1)} L
                  </strong>
                </div>
                <div className="detail-row">
                  <span className="muted-sm">Custo por km</span>
                  <strong className="tabular">R$ {interval.costPerKm.toFixed(2)} / km</strong>
                </div>
              </>
            )}
            {interval.isMixedTank && (
              <div className="detail-row">
                <span className="muted-sm">Mistura no tanque</span>
                <span className="badge badge-warn">Tanque Misto</span>
              </div>
            )}
          </div>
        )}

        <div className="sheet-actions">
          <button
            type="button"
            className="btn-ghost-danger inline-icon-row"
            style={{ justifyContent: 'center' }}
            onClick={handleDeleteClick}
          >
            <TrashIcon size={15} />
            <span>{confirmDelete ? 'Confirmar exclusão?' : 'Excluir'}</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onEdit(entry)}
          >
            Editar Abastecimento
          </button>
        </div>
      </div>
    </div>
  );
};
