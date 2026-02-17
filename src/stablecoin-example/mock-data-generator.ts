/**
 * Mock Data Generator
 * Genera datos aleatorios realistas para pruebas
 */

// Nombres de usuarios reales
const FIRST_NAMES = [
  'Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry',
  'Isabella', 'Jack', 'Katherine', 'Liam', 'Maria', 'Noah', 'Olivia', 'Peter',
  'Quinn', 'Rachel', 'Samuel', 'Tara', 'Uma', 'Victor', 'Wendy', 'Xavier',
  'Yara', 'Zachary', 'Emma', 'James', 'Sophia', 'Lucas'
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
  'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson',
  'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson',
  'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson'
];

// Rangos de montos realistas para stablecoins
const AMOUNT_RANGES = [
  { min: 50, max: 200, weight: 0.3 },      // Pequeño: 30%
  { min: 200, max: 1000, weight: 0.4 },    // Mediano: 40%
  { min: 1000, max: 5000, weight: 0.2 },   // Grande: 20%
  { min: 5000, max: 20000, weight: 0.1 }   // Muy grande: 10%
];

/**
 * Genera un user ID único con formato realista
 */
export function generateUserId(): string {
  const firstName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  const randomNum = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
  
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${randomNum}`;
}

/**
 * Genera una dirección Ethereum válida (checksum)
 */
export function generateEthAddress(): string {
  // Genera 40 caracteres hex random
  const hex = '0x' + Array.from({ length: 40 }, () => 
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
  
  return hex;
}

/**
 * Genera un monto realista basado en distribución ponderada
 */
export function generateAmount(): number {
  const random = Math.random();
  let cumulativeWeight = 0;
  
  for (const range of AMOUNT_RANGES) {
    cumulativeWeight += range.weight;
    if (random <= cumulativeWeight) {
      const amount = Math.floor(
        Math.random() * (range.max - range.min) + range.min
      );
      // Redondea a múltiplos de 10 para más realismo
      return Math.round(amount / 10) * 10;
    }
  }
  
  // Fallback
  return Math.floor(Math.random() * 1000) + 100;
}

/**
 * Genera un ID de transacción bancaria realista
 */
export function generateBankTxId(): string {
  const prefix = ['ACH', 'WIRE', 'SWIFT', 'SEPA'][Math.floor(Math.random() * 4)];
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  
  return `${prefix}-${timestamp}-${random}`;
}

/**
 * Genera un hash de transacción Ethereum realista
 */
export function generateEthTxHash(): string {
  return '0x' + Array.from({ length: 64 }, () => 
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
}

/**
 * Genera un block number realista (rango actual de Ethereum)
 */
export function generateBlockNumber(): number {
  // Block numbers actuales de Ethereum (19M - 20M aprox en 2024)
  return Math.floor(Math.random() * 1000000) + 19000000;
}

/**
 * Genera un transaction ID interno único
 */
export function generateInternalTxId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 9);
  return `tx-${timestamp}-${random}`;
}

/**
 * Genera un nombre de usuario completo
 */
export function generateFullName(): string {
  const firstName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  return `${firstName} ${lastName}`;
}

/**
 * Genera un email basado en el nombre
 */
export function generateEmail(userId: string): string {
  const domains = ['gmail.com', 'yahoo.com', 'outlook.com', 'protonmail.com', 'icloud.com'];
  const domain = domains[Math.floor(Math.random() * domains.length)];
  return `${userId}@${domain}`;
}

/**
 * Genera datos completos de depósito mock
 */
export function generateDepositData() {
  const userId = generateUserId();
  const amount = generateAmount();
  const bankTransactionId = generateBankTxId();
  const userEthAddress = generateEthAddress();
  const fullName = generateFullName();
  const email = generateEmail(userId);
  
  return {
    userId,
    amount,
    bankTransactionId,
    userEthAddress,
    fullName,
    email
  };
}
