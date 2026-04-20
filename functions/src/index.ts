import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import Stripe from "stripe";

admin.initializeApp();
const db = admin.firestore();

// Note: In production, use `firebase functions:secrets:set STRIPE_SECRET_KEY`
// and pass it dynamically. For this MVP/QA, we'll read from process.env if available, 
// or fallback to the defineString/secrets config.
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || (functions.config() as any).stripe?.secret_key;
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || (functions.config() as any).stripe?.webhook_secret;

const stripe = new Stripe(STRIPE_SECRET_KEY as string, {
  apiVersion: "2023-10-16",
});

export const createCheckoutSession = functions.region("europe-west1").https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Debes iniciar sesión.");
  }

  const { plan, priceId } = data;
  if (!plan || !priceId) {
    throw new functions.https.HttpsError("invalid-argument", "Falta el plan o priceId.");
  }

  const uid = context.auth.uid;
  const driverDoc = await db.collection("drivers").where("userId", "==", uid).limit(1).get();
  
  if (driverDoc.empty) {
    throw new functions.https.HttpsError("not-found", "Conductor no encontrado.");
  }

  const driverData = driverDoc.docs[0].data();
  const driverRefId = driverDoc.docs[0].id;
  const userRecord = await admin.auth().getUser(uid);

  let customerId = driverData.stripeCustomerId;

  if (!customerId) {
    // Create new Stripe customer
    const customer = await stripe.customers.create({
      email: userRecord.email,
      metadata: {
        firebaseUID: uid,
        driverId: driverRefId,
      },
    });
    customerId = customer.id;
    await db.collection("drivers").doc(driverRefId).update({ stripeCustomerId: customerId });
  }

  // Create Checkout Session
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    payment_method_types: ["card"],
    mode: "subscription",
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: `adria://routes?success=true`,
    cancel_url: `adria://plans?canceled=true`,
    metadata: {
      firebaseUID: uid,
      driverId: driverRefId,
      plan: plan,
    },
  });

  return { url: session.url };
});

export const createPortalSession = functions.region("europe-west1").https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Debes iniciar sesión.");
  }

  const uid = context.auth.uid;
  const driverDoc = await db.collection("drivers").where("userId", "==", uid).limit(1).get();
  
  if (driverDoc.empty) {
    throw new functions.https.HttpsError("not-found", "Conductor no encontrado.");
  }

  const customerId = driverDoc.docs[0].data().stripeCustomerId;

  if (!customerId) {
    throw new functions.https.HttpsError("failed-precondition", "No tienes una suscripción activa.");
  }

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `adria://profile`,
  });

  return { url: portalSession.url };
});

export const stripeWebhook = functions.region("europe-west1").https.onRequest(async (req, res) => {
  const sig = req.headers["stripe-signature"];

  if (!sig || !STRIPE_WEBHOOK_SECRET) {
    res.status(400).send("Missing signature or webhook secret");
    return;
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.rawBody, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err: any) {
    functions.logger.error("Webhook signature verification failed.", err.message);
    res.status(400).send(`Webhook Error: ${err.message}`);
    return;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const driverId = session.metadata?.driverId;
        const plan = session.metadata?.plan;
        
        if (driverId && plan) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
          await db.collection("drivers").doc(driverId).update({
            subscriptionPlan: plan,
            subscriptionStatus: "active",
            subscriptionExpiry: new Date(subscription.current_period_end * 1000).toISOString(),
            guidedOnboardingCompleted: true, // Auto-complete if they pay
          });
          functions.logger.info(`Subscription activated for driver ${driverId}`);
        }
        break;
      }
      
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.subscription) {
          const subscription = await stripe.subscriptions.retrieve(invoice.subscription as string);
          const customerId = invoice.customer as string;
          
          const driverQuery = await db.collection("drivers").where("stripeCustomerId", "==", customerId).get();
          if (!driverQuery.empty) {
            await driverQuery.docs[0].ref.update({
              subscriptionStatus: "active",
              subscriptionExpiry: new Date(subscription.current_period_end * 1000).toISOString(),
            });
            functions.logger.info(`Subscription renewed for customer ${customerId}`);
          }
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;
        
        const driverQuery = await db.collection("drivers").where("stripeCustomerId", "==", customerId).get();
        if (!driverQuery.empty) {
          await driverQuery.docs[0].ref.update({
            subscriptionStatus: "past_due",
          });
          functions.logger.info(`Payment failed for customer ${customerId}, status set to past_due`);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;
        
        const driverQuery = await db.collection("drivers").where("stripeCustomerId", "==", customerId).get();
        if (!driverQuery.empty) {
          await driverQuery.docs[0].ref.update({
            subscriptionStatus: "canceled",
            subscriptionPlan: "free", // Downgrade to free plan
          });
          functions.logger.info(`Subscription canceled for customer ${customerId}, downgraded to free`);
        }
        break;
      }

      default:
        functions.logger.warn(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (err: any) {
    functions.logger.error("Error processing webhook:", err);
    res.status(500).send(`Server Error: ${err.message}`);
  }
});
