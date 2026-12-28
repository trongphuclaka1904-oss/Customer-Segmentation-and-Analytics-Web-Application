"""Tạo bốn bảng ban đầu

Revision ID: 0001
Revises: 
Create Date: 2026-12-28 14:18:00.267850
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('api_operations',
    sa.Column('operation_id', sa.Uuid(), nullable=False),
    sa.Column('endpoint', sa.Text(), nullable=False),
    sa.Column('request_key', sa.Text(), nullable=False),
    sa.Column('request_hash', sa.Text(), nullable=False),
    sa.Column('response_json', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('response_status', sa.SmallInteger(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('operation_id'),
    sa.UniqueConstraint('endpoint', 'request_key', name='uq_api_operations_request')
    )
    op.create_table('customers',
    sa.Column('id', sa.BigInteger(), sa.Identity(always=False), nullable=False),
    sa.Column('fresh', sa.Integer(), nullable=False),
    sa.Column('milk', sa.Integer(), nullable=False),
    sa.Column('grocery', sa.Integer(), nullable=False),
    sa.Column('frozen', sa.Integer(), nullable=False),
    sa.Column('detergents_paper', sa.Integer(), nullable=False),
    sa.Column('delicassen', sa.Integer(), nullable=False),
    sa.Column('channel', sa.SmallInteger(), nullable=True),
    sa.Column('region', sa.SmallInteger(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('source_hash', sa.Text(), nullable=True),
    sa.Column('source_row', sa.Integer(), nullable=True),
    sa.CheckConstraint('(source_hash IS NULL) = (source_row IS NULL)', name='ck_customers_source_pair'),
    sa.CheckConstraint('channel IN (1, 2)', name='ck_customers_channel'),
    sa.CheckConstraint('delicassen >= 0', name='ck_customers_delicassen'),
    sa.CheckConstraint('detergents_paper >= 0', name='ck_customers_detergents_paper'),
    sa.CheckConstraint('fresh >= 0', name='ck_customers_fresh'),
    sa.CheckConstraint('frozen >= 0', name='ck_customers_frozen'),
    sa.CheckConstraint('grocery >= 0', name='ck_customers_grocery'),
    sa.CheckConstraint('milk >= 0', name='ck_customers_milk'),
    sa.CheckConstraint('region IN (1, 2, 3)', name='ck_customers_region'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('source_hash', 'source_row', name='uq_customers_source')
    )
    op.create_table('model_versions',
    sa.Column('version', sa.Text(), nullable=False),
    sa.Column('k', sa.Integer(), nullable=False),
    sa.Column('artifact_key', sa.Text(), nullable=False),
    sa.Column('metadata', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('is_active', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    sa.CheckConstraint('k >= 2', name='ck_model_versions_k'),
    sa.PrimaryKeyConstraint('version'),
    sa.UniqueConstraint('artifact_key', name='uq_model_versions_artifact_key')
    )
    op.create_index('uq_model_versions_active', 'model_versions', ['is_active'], unique=True, postgresql_where=sa.text('is_active'))
    op.create_table('customer_segments',
    sa.Column('id', sa.BigInteger(), sa.Identity(always=False), nullable=False),
    sa.Column('customer_id', sa.BigInteger(), nullable=False),
    sa.Column('model_version', sa.Text(), nullable=False),
    sa.Column('segment_id', sa.Integer(), nullable=False),
    sa.Column('assigned_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('operation_id', sa.Uuid(), nullable=True),
    sa.CheckConstraint('segment_id >= 0', name='ck_customer_segments_segment_id'),
    sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ),
    sa.ForeignKeyConstraint(['model_version'], ['model_versions.version'], ),
    sa.ForeignKeyConstraint(['operation_id'], ['api_operations.operation_id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('operation_id', name='uq_customer_segments_operation_id')
    )
    op.create_index('ix_customer_segments_history', 'customer_segments', ['model_version', sa.literal_column('assigned_at DESC'), sa.literal_column('id DESC')], unique=False)
    op.create_index('ix_customer_segments_latest', 'customer_segments', ['model_version', 'customer_id', sa.literal_column('assigned_at DESC'), sa.literal_column('id DESC')], unique=False)


def downgrade() -> None:
    op.drop_index('ix_customer_segments_latest', table_name='customer_segments')
    op.drop_index('ix_customer_segments_history', table_name='customer_segments')
    op.drop_table('customer_segments')
    op.drop_index('uq_model_versions_active', table_name='model_versions', postgresql_where=sa.text('is_active'))
    op.drop_table('model_versions')
    op.drop_table('customers')
    op.drop_table('api_operations')
