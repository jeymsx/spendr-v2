import 'react-image-crop/dist/ReactCrop.css'
/**
 * The account form: adding and editing an account, as a sheet or a page.
 *
 * The front door for its callers; the work lives in ./form/:
 *   accountRow           form values to an accounts row, and creating one
 *   AccountFormSheet     the form itself: state, save and delete
 *   AccountFormIdentity  card, name, type, network, kind, role, parent
 *   AccountFormBalance   the balance and what went in
 *   AccountFormTerms     a loan's and a card's terms
 *   AccountFormQr        the payment QR
 */

export {
  buildAccountRow,
  createAccount,
} from './form/accountRow'
export {
  AccountFormSheet,
} from './form/AccountFormSheet'
