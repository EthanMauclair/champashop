import { describe, expect, it } from 'vitest'
import type { CartEntry } from '../../app/types/cart'
import type { CheckoutContact } from '../../app/types/checkout'
import type { User } from '../../app/types/dummyjson'
import {
  CHECKOUT_STEPS,
  CONTACT_FIELDS,
  PAYMENT_OPTIONS,
  contactFromUser,
  createOrderNumber,
  emptyContact,
  fieldId,
  hasErrors,
  isContactEmpty,
  isPaymentMethod,
  normalizePhone,
  parseCheckoutStep,
  paymentLabel,
  resolveAccessibleStep,
  stepLabel,
  stepTitle,
  toCartsAddPayload,
  toErrorSummary,
  toOrderLines,
  validateContact,
} from '../../app/utils/checkout'

const validContact: CheckoutContact = {
  firstName: 'Emily',
  lastName: 'Johnson',
  address: '12 rue de la République',
  postalCode: '10000',
  city: 'Troyes',
  phone: '06 12 34 56 78',
}

describe('étapes du tunnel', () => {
  it('compte 5 étapes dans l’ordre du sujet', () => {
    expect(CHECKOUT_STEPS.map(step => step.label)).toEqual(['Panier', 'Connexion', 'Coordonnées', 'Livraison et paiement', 'Confirmation'])
  })

  it('stepTitle : « Étape 3 sur 5 – Coordonnées · ChampaShop »', () => {
    expect(stepTitle(3)).toBe('Étape 3 sur 5 – Coordonnées · ChampaShop')
    expect(stepTitle(4)).toBe('Étape 4 sur 5 – Livraison et paiement · ChampaShop')
    expect(stepLabel(5)).toBe('Confirmation')
  })

  it('parseCheckoutStep : 3, 4, 5 ; le reste donne 3', () => {
    expect(parseCheckoutStep('4')).toBe(4)
    expect(parseCheckoutStep(5)).toBe(5)
    expect(parseCheckoutStep(['4', '5'])).toBe(4)
    for (const raw of [undefined, null, '1', '2', '6', 'abc', '', {}]) {
      expect(parseCheckoutStep(raw)).toBe(3)
    }
  })

  it('resolveAccessibleStep : pas d’étape 4 sans coordonnées, pas d’étape 5 sans commande', () => {
    expect(resolveAccessibleStep(4, { hasValidContact: false, hasOrder: false })).toBe(3)
    expect(resolveAccessibleStep(4, { hasValidContact: true, hasOrder: false })).toBe(4)
    expect(resolveAccessibleStep(5, { hasValidContact: true, hasOrder: false })).toBe(3)
    expect(resolveAccessibleStep(5, { hasValidContact: true, hasOrder: true })).toBe(5)
    expect(resolveAccessibleStep(3, { hasValidContact: false, hasOrder: false })).toBe(3)
  })
})

describe('validateContact (Zod, messages en français)', () => {
  it('accepte des coordonnées valides et normalise le téléphone', () => {
    const result = validateContact(validContact)
    expect(result).toEqual({ ok: true, data: { ...validContact, phone: '0612345678' } })
  })

  it('retire les espaces autour des champs', () => {
    const result = validateContact({ ...validContact, city: '  Troyes  ' })
    expect(result.ok && result.data.city).toBe('Troyes')
  })

  it('formulaire vide : une erreur par champ, en français', () => {
    const result = validateContact(emptyContact())
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual([...CONTACT_FIELDS].sort())
      expect(result.errors.firstName).toBe('Indiquez votre prénom.')
      expect(result.errors.phone).toBe('Indiquez votre numéro de téléphone.')
    }
  })

  it('code postal : exactement 5 chiffres', () => {
    for (const postalCode of ['1000', '100000', 'abcde', '10 00', '1000a']) {
      const result = validateContact({ ...validContact, postalCode })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.errors.postalCode).toContain('5 chiffres')
      }
    }
    expect(validateContact({ ...validContact, postalCode: '75001' }).ok).toBe(true)
  })

  it('téléphone : formats français acceptés, autres refusés', () => {
    for (const phone of ['0612345678', '06.12.34.56.78', '06-12-34-56-78', '+33612345678', '+33 6 12 34 56 78']) {
      expect(validateContact({ ...validContact, phone }).ok).toBe(true)
    }
    for (const phone of ['061234567', '0012345678', '+81 965-431-3024', 'abcdefghij', '06 12 34 56 789']) {
      const result = validateContact({ ...validContact, phone })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.errors.phone).toContain('invalide')
      }
    }
  })

  it('un champ blanc (espaces) est refusé comme un champ vide', () => {
    const result = validateContact({ ...validContact, lastName: '   ' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.lastName).toBe('Indiquez votre nom.')
    }
  })

  it('ne garde que le premier message par champ', () => {
    const result = validateContact({ ...validContact, postalCode: '' })
    if (!result.ok) {
      expect(result.errors.postalCode).toBe('Indiquez votre code postal.')
    }
  })

  it('normalizePhone retire espaces, points et tirets', () => {
    expect(normalizePhone('06 12-34.56 78')).toBe('0612345678')
  })
})

describe('pré-remplissage et récapitulatif d’erreurs', () => {
  const user: User = {
    id: 1,
    username: 'emilys',
    email: 'emily@x.fr',
    firstName: 'Emily',
    lastName: 'Johnson',
    gender: 'female',
    image: '',
    phone: '+81 965-431-3024',
    address: { address: '626 Main Street', city: 'Phoenix', postalCode: '29112' },
  }

  it('contactFromUser reprend les champs de /auth/me', () => {
    expect(contactFromUser(user)).toEqual({
      firstName: 'Emily',
      lastName: 'Johnson',
      address: '626 Main Street',
      postalCode: '29112',
      city: 'Phoenix',
      phone: '+81 965-431-3024',
    })
  })

  it('contactFromUser tolère un compte sans adresse ni téléphone', () => {
    expect(contactFromUser({ ...user, phone: undefined, address: undefined })).toEqual({
      firstName: 'Emily', lastName: 'Johnson', address: '', postalCode: '', city: '', phone: '',
    })
  })

  it('isContactEmpty', () => {
    expect(isContactEmpty(emptyContact())).toBe(true)
    expect(isContactEmpty({ ...emptyContact(), city: '  ' })).toBe(true)
    expect(isContactEmpty({ ...emptyContact(), city: 'Troyes' })).toBe(false)
  })

  it('toErrorSummary : un lien par champ en erreur, dans l’ordre du formulaire', () => {
    const summary = toErrorSummary({ phone: 'tel', firstName: 'prénom' }, CONTACT_FIELDS)
    expect(summary).toEqual([
      { fieldId: 'checkout-firstName', message: 'prénom' },
      { fieldId: 'checkout-phone', message: 'tel' },
    ])
    expect(fieldId('city')).toBe('checkout-city')
  })

  it('hasErrors', () => {
    expect(hasErrors({})).toBe(false)
    expect(hasErrors({ city: '' })).toBe(false)
    expect(hasErrors({ city: 'Indiquez votre ville.' })).toBe(true)
  })
})

describe('paiement fictif', () => {
  it('propose Carte et Virement, sans saisie de numéro', () => {
    expect(PAYMENT_OPTIONS.map(option => option.value)).toEqual(['card', 'transfer'])
    expect(PAYMENT_OPTIONS.every(option => option.description.includes('Paiement fictif'))).toBe(true)
  })

  it('isPaymentMethod et paymentLabel', () => {
    expect(isPaymentMethod('card')).toBe(true)
    expect(isPaymentMethod('paypal')).toBe(false)
    expect(isPaymentMethod(undefined)).toBe(false)
    expect(paymentLabel('transfer')).toBe('Virement')
  })
})

describe('commande', () => {
  const entries: CartEntry[] = [
    { item: { productId: 5, quantity: 2 }, product: { id: 5, title: 'Pommes', price: 4.99, category: 'groceries', stock: 10, thumbnail: 't.png' } },
  ]

  it('toOrderLines fige les lignes en centimes', () => {
    expect(toOrderLines(entries)).toEqual([{ productId: 5, title: 'Pommes', thumbnail: 't.png', quantity: 2, unitPriceCents: 499 }])
  })

  it('toCartsAddPayload : identifiants et quantités uniquement', () => {
    expect(toCartsAddPayload(1, entries)).toEqual({ userId: 1, products: [{ id: 5, quantity: 2 }] })
  })

  it('createOrderNumber : identifiant du panier renvoyé par l’API', () => {
    expect(createOrderNumber(new Date(2026, 9, 12), 51, 0.5)).toBe('CS-2026-000051')
  })

  it('createOrderNumber : repli sur la date et un aléa si l’API ne renvoie rien d’utilisable', () => {
    expect(createOrderNumber(new Date(2026, 9, 12), undefined, 0)).toBe('CS-20261012-1000')
    expect(createOrderNumber(new Date(2026, 0, 5), 'x', 0.5)).toBe('CS-20260105-5500')
    expect(createOrderNumber(new Date(2026, 0, 5), -3, 5)).toBe('CS-20260105-9999')
    expect(createOrderNumber(new Date(2026, 0, 5), 1.5, -1)).toBe('CS-20260105-1000')
  })
})
