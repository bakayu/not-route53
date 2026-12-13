from alembic import context

from app.database import create_database_engine
from app.models.dns_record import DnsRecordSet
from app.models.hosted_zone import HostedZone
from app.models.workspace import Workspace

target_metadata = HostedZone.metadata
assert target_metadata is Workspace.metadata is DnsRecordSet.metadata
engine = create_database_engine()

try:
    if context.is_offline_mode():
        context.configure(
            dialect_name=engine.dialect.name,
            target_metadata=target_metadata,
            literal_binds=True,
            render_as_batch=True,
        )
        with context.begin_transaction():
            context.run_migrations()
    else:
        with engine.begin() as connection:
            connection.exec_driver_sql("BEGIN IMMEDIATE")
            context.configure(
                connection=connection,
                target_metadata=target_metadata,
                render_as_batch=True,
            )
            with context.begin_transaction():
                context.run_migrations()
finally:
    engine.dispose()
