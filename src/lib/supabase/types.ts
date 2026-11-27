
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"organization_id": string,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"organization_id": string,"summary": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"organization_id"?: string,"summary"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_log_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"apartments": {
                  Row: {
                    "area_sqm": number | null,"created_at": string,"floor": number | null,"id": string,"monthly_rent": number,"notes": string | null,"operating_costs": number,"organization_id": string,"property_id": string,"rooms": number | null,"status": string,"unit_number": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_sqm"?: number | null,"created_at"?: string,"floor"?: number | null,"id"?: string,"monthly_rent"?: number,"notes"?: string | null,"operating_costs"?: number,"organization_id": string,"property_id": string,"rooms"?: number | null,"status"?: string,"unit_number": string,"updated_at"?: string
                  }
                  Update: {
                    "area_sqm"?: number | null,"created_at"?: string,"floor"?: number | null,"id"?: string,"monthly_rent"?: number,"notes"?: string | null,"operating_costs"?: number,"organization_id"?: string,"property_id"?: string,"rooms"?: number | null,"status"?: string,"unit_number"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "apartments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "apartments_property_id_organization_id_fkey"
      columns: ["property_id","organization_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"bank_transactions": {
                  Row: {
                    "amount": number,"booking_date": string,"counterparty": string | null,"created_at": string,"dedupe_hash": string,"iban": string | null,"id": string,"import_batch_id": string,"match_reason": string | null,"match_score": number | null,"match_status": string,"organization_id": string,"reference": string | null,"suggested_payment_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"booking_date": string,"counterparty"?: string | null,"created_at"?: string,"dedupe_hash": string,"iban"?: string | null,"id"?: string,"import_batch_id": string,"match_reason"?: string | null,"match_score"?: number | null,"match_status"?: string,"organization_id": string,"reference"?: string | null,"suggested_payment_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"booking_date"?: string,"counterparty"?: string | null,"created_at"?: string,"dedupe_hash"?: string,"iban"?: string | null,"id"?: string,"import_batch_id"?: string,"match_reason"?: string | null,"match_score"?: number | null,"match_status"?: string,"organization_id"?: string,"reference"?: string | null,"suggested_payment_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bank_transactions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bank_transactions_suggested_payment_id_organization_id_fkey"
      columns: ["suggested_payment_id","organization_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"contractors": {
                  Row: {
                    "company": string | null,"created_at": string,"email": string | null,"id": string,"name": string,"notes": string | null,"organization_id": string,"phone": string | null,"trade": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"organization_id": string,"phone"?: string | null,"trade"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "company"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"organization_id"?: string,"phone"?: string | null,"trade"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contractors_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "category": string,"created_at": string,"id": string,"last_message_at": string,"organization_id": string,"subject": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"organization_id": string,"subject": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"organization_id"?: string,"subject"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_tenant_id_organization_id_fkey"
      columns: ["tenant_id","organization_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "ai_extraction": Json | null,"apartment_id": string | null,"category": string,"created_at": string,"id": string,"lease_id": string | null,"maintenance_request_id": string | null,"mime_type": string,"name": string,"organization_id": string,"property_id": string | null,"size_bytes": number,"storage_path": string,"tenant_id": string | null,"updated_at": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_extraction"?: Json | null,"apartment_id"?: string | null,"category"?: string,"created_at"?: string,"id"?: string,"lease_id"?: string | null,"maintenance_request_id"?: string | null,"mime_type": string,"name": string,"organization_id": string,"property_id"?: string | null,"size_bytes": number,"storage_path": string,"tenant_id"?: string | null,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "ai_extraction"?: Json | null,"apartment_id"?: string | null,"category"?: string,"created_at"?: string,"id"?: string,"lease_id"?: string | null,"maintenance_request_id"?: string | null,"mime_type"?: string,"name"?: string,"organization_id"?: string,"property_id"?: string | null,"size_bytes"?: number,"storage_path"?: string,"tenant_id"?: string | null,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_apartment_id_organization_id_fkey"
      columns: ["apartment_id","organization_id"]
isOneToOne: false
      referencedRelation: "apartments"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "documents_lease_id_organization_id_fkey"
      columns: ["lease_id","organization_id"]
isOneToOne: false
      referencedRelation: "leases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "documents_maintenance_request_id_organization_id_fkey"
      columns: ["maintenance_request_id","organization_id"]
isOneToOne: false
      referencedRelation: "maintenance_requests"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "documents_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_property_id_organization_id_fkey"
      columns: ["property_id","organization_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "documents_tenant_id_organization_id_fkey"
      columns: ["tenant_id","organization_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"leases": {
                  Row: {
                    "apartment_id": string,"created_at": string,"deposit": number,"document_id": string | null,"end_date": string | null,"id": string,"important_clauses": NonNullable<Json>,"monthly_rent": number,"notes": string | null,"operating_costs": number,"organization_id": string,"payment_due_day": number,"start_date": string,"status": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "apartment_id": string,"created_at"?: string,"deposit"?: number,"document_id"?: string | null,"end_date"?: string | null,"id"?: string,"important_clauses"?: NonNullable<Json>,"monthly_rent": number,"notes"?: string | null,"operating_costs"?: number,"organization_id": string,"payment_due_day"?: number,"start_date": string,"status"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "apartment_id"?: string,"created_at"?: string,"deposit"?: number,"document_id"?: string | null,"end_date"?: string | null,"id"?: string,"important_clauses"?: NonNullable<Json>,"monthly_rent"?: number,"notes"?: string | null,"operating_costs"?: number,"organization_id"?: string,"payment_due_day"?: number,"start_date"?: string,"status"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leases_apartment_id_organization_id_fkey"
      columns: ["apartment_id","organization_id"]
isOneToOne: false
      referencedRelation: "apartments"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "leases_document_id_organization_id_fkey"
      columns: ["document_id","organization_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "leases_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leases_tenant_id_organization_id_fkey"
      columns: ["tenant_id","organization_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"maintenance_comments": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"organization_id": string,"request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"organization_id": string,"request_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"organization_id"?: string,"request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_comments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_comments_request_id_organization_id_fkey"
      columns: ["request_id","organization_id"]
isOneToOne: false
      referencedRelation: "maintenance_requests"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"maintenance_requests": {
                  Row: {
                    "actual_cost": number | null,"apartment_id": string | null,"category": string,"completed_at": string | null,"contractor_id": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_date": string | null,"estimated_cost": number | null,"id": string,"organization_id": string,"priority": string,"property_id": string,"reported_at": string,"status": string,"tenant_id": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_cost"?: number | null,"apartment_id"?: string | null,"category"?: string,"completed_at"?: string | null,"contractor_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"estimated_cost"?: number | null,"id"?: string,"organization_id": string,"priority"?: string,"property_id": string,"reported_at"?: string,"status"?: string,"tenant_id"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "actual_cost"?: number | null,"apartment_id"?: string | null,"category"?: string,"completed_at"?: string | null,"contractor_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"estimated_cost"?: number | null,"id"?: string,"organization_id"?: string,"priority"?: string,"property_id"?: string,"reported_at"?: string,"status"?: string,"tenant_id"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_requests_apartment_id_organization_id_fkey"
      columns: ["apartment_id","organization_id"]
isOneToOne: false
      referencedRelation: "apartments"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "maintenance_requests_contractor_id_organization_id_fkey"
      columns: ["contractor_id","organization_id"]
isOneToOne: false
      referencedRelation: "contractors"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "maintenance_requests_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_requests_property_id_organization_id_fkey"
      columns: ["property_id","organization_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "maintenance_requests_tenant_id_organization_id_fkey"
      columns: ["tenant_id","organization_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "ai_generated": boolean,"body": string,"channel": string,"conversation_id": string,"created_at": string,"created_by": string | null,"direction": string,"error": string | null,"id": string,"organization_id": string,"provider_message_id": string | null,"sent_at": string | null,"status": string,"subject": string | null,"to_address": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_generated"?: boolean,"body": string,"channel"?: string,"conversation_id": string,"created_at"?: string,"created_by"?: string | null,"direction"?: string,"error"?: string | null,"id"?: string,"organization_id": string,"provider_message_id"?: string | null,"sent_at"?: string | null,"status"?: string,"subject"?: string | null,"to_address"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "ai_generated"?: boolean,"body"?: string,"channel"?: string,"conversation_id"?: string,"created_at"?: string,"created_by"?: string | null,"direction"?: string,"error"?: string | null,"id"?: string,"organization_id"?: string,"provider_message_id"?: string | null,"sent_at"?: string | null,"status"?: string,"subject"?: string | null,"to_address"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_organization_id_fkey"
      columns: ["conversation_id","organization_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "messages_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"dedupe_key": string | null,"id": string,"link": string | null,"organization_id": string,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"link"?: string | null,"organization_id": string,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"link"?: string | null,"organization_id"?: string,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_members": {
                  Row: {
                    "created_at": string,"id": string,"organization_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"organization_id": string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"organization_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_members_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "country": string,"created_at": string,"created_by": string | null,"id": string,"is_demo": boolean,"name": string,"sender_email": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_demo"?: boolean,"name": string,"sender_email"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "country"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_demo"?: boolean,"name"?: string,"sender_email"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_records": {
                  Row: {
                    "amount": number,"bank_transaction_id": string | null,"created_at": string,"created_by": string | null,"id": string,"method": string,"note": string | null,"organization_id": string,"paid_on": string,"payment_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"bank_transaction_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method"?: string,"note"?: string | null,"organization_id": string,"paid_on": string,"payment_id": string
                  }
                  Update: {
                    "amount"?: number,"bank_transaction_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method"?: string,"note"?: string | null,"organization_id"?: string,"paid_on"?: string,"payment_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_records_bank_transaction_id_organization_id_fkey"
      columns: ["bank_transaction_id","organization_id"]
isOneToOne: false
      referencedRelation: "bank_transactions"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "payment_records_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_records_payment_id_organization_id_fkey"
      columns: ["payment_id","organization_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_due": number,"amount_paid": number,"apartment_id": string,"created_at": string,"due_date": string,"id": string,"last_reminder_at": string | null,"lease_id": string,"notes": string | null,"organization_id": string,"paid_date": string | null,"period_month": string,"status": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_due": number,"amount_paid"?: number,"apartment_id": string,"created_at"?: string,"due_date": string,"id"?: string,"last_reminder_at"?: string | null,"lease_id": string,"notes"?: string | null,"organization_id": string,"paid_date"?: string | null,"period_month": string,"status"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_due"?: number,"amount_paid"?: number,"apartment_id"?: string,"created_at"?: string,"due_date"?: string,"id"?: string,"last_reminder_at"?: string | null,"lease_id"?: string,"notes"?: string | null,"organization_id"?: string,"paid_date"?: string | null,"period_month"?: string,"status"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_apartment_id_organization_id_fkey"
      columns: ["apartment_id","organization_id"]
isOneToOne: false
      referencedRelation: "apartments"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "payments_lease_id_organization_id_fkey"
      columns: ["lease_id","organization_id"]
isOneToOne: false
      referencedRelation: "leases"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "payments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_tenant_id_organization_id_fkey"
      columns: ["tenant_id","organization_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string | null,"id": string,"locale": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string | null,"id": string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string | null,"id"?: string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"properties": {
                  Row: {
                    "address": string,"city": string,"construction_year": number | null,"country": string,"created_at": string,"id": string,"image_path": string | null,"name": string,"notes": string | null,"organization_id": string,"planned_units": number | null,"postal_code": string,"property_type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"city": string,"construction_year"?: number | null,"country"?: string,"created_at"?: string,"id"?: string,"image_path"?: string | null,"name": string,"notes"?: string | null,"organization_id": string,"planned_units"?: number | null,"postal_code": string,"property_type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string,"city"?: string,"construction_year"?: number | null,"country"?: string,"created_at"?: string,"id"?: string,"image_path"?: string | null,"name"?: string,"notes"?: string | null,"organization_id"?: string,"planned_units"?: number | null,"postal_code"?: string,"property_type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "properties_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"stripe_events": {
                  Row: {
                    "id": string,"processed_at": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"processed_at"?: string,"type": string
                  }
                  Update: {
                    "id"?: string,"processed_at"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"created_at": string,"current_period_end": string | null,"id": string,"last_event_at": string | null,"organization_id": string,"plan": string,"status": string,"stripe_customer_id": string | null,"stripe_price_id": string | null,"stripe_subscription_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"last_event_at"?: string | null,"organization_id": string,"plan"?: string,"status"?: string,"stripe_customer_id"?: string | null,"stripe_price_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"last_event_at"?: string | null,"organization_id"?: string,"plan"?: string,"status"?: string,"stripe_customer_id"?: string | null,"stripe_price_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assigned_to": string | null,"completed_at": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_date": string | null,"id": string,"maintenance_request_id": string | null,"organization_id": string,"priority": string,"property_id": string | null,"source": string,"status": string,"tenant_id": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"id"?: string,"maintenance_request_id"?: string | null,"organization_id": string,"priority"?: string,"property_id"?: string | null,"source"?: string,"status"?: string,"tenant_id"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"id"?: string,"maintenance_request_id"?: string | null,"organization_id"?: string,"priority"?: string,"property_id"?: string | null,"source"?: string,"status"?: string,"tenant_id"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_maintenance_request_id_organization_id_fkey"
      columns: ["maintenance_request_id","organization_id"]
isOneToOne: false
      referencedRelation: "maintenance_requests"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "tasks_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_property_id_organization_id_fkey"
      columns: ["property_id","organization_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "tasks_tenant_id_organization_id_fkey"
      columns: ["tenant_id","organization_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id","organization_id"]
    }
                  ]
                },"tenants": {
                  Row: {
                    "created_at": string,"email": string | null,"first_name": string,"id": string,"last_name": string,"notes": string | null,"organization_id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"first_name": string,"id"?: string,"last_name": string,"notes"?: string | null,"organization_id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"first_name"?: string,"id"?: string,"last_name"?: string,"notes"?: string | null,"organization_id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenants_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "generate_payments_for_month":
{ Args: { "p_month": string,"p_org": string }; Returns: number
                           },
"is_org_admin":
{ Args: { "org": string }; Returns: boolean
                           },
"is_org_member":
{ Args: { "org": string }; Returns: boolean
                           },
"notify_org":
{ Args: { "p_body_de": string,"p_body_en": string,"p_dedupe": string,"p_exclude_user"?: string,"p_link": string,"p_only_user"?: string,"p_org": string,"p_title_de": string,"p_title_en": string,"p_type": string }; Returns: number
                           },
"org_apartment_limit":
{ Args: { "org": string }; Returns: number
                           },
"org_member_directory":
{ Args: { "p_org": string }; Returns: {
              "email": string,"full_name": string,"joined_at": string,"role": string,"user_id": string
            }[]
                           },
"refresh_apartment_statuses":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"refresh_payment_statuses":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"run_daily_jobs":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"storage_object_org_access":
{ Args: { "object_name": string }; Returns: boolean
                           },
"sync_apartment_status":
{ Args: { "apt": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
