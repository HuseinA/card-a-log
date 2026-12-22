"""choose which part of a photo shows on the card"""
import sqlalchemy as sa
from alembic import op

from app import images

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade():
    for name, value in (('ratio', '1'), ('zoom', '1'), ('x', '0.5'), ('y', '0.5')):
        op.add_column('item_images', sa.Column(name, sa.Float(), server_default=value, nullable=False))
    # The photos that were already there
    db = op.get_bind()
    for id, filename in db.execute(sa.text('SELECT id, filename FROM item_images')).all():
        ratio = images.make_card_size(filename)
        if ratio:
            db.execute(sa.text('UPDATE item_images SET ratio = :ratio WHERE id = :id'), {'id': id, 'ratio': ratio})


def downgrade():
    for name in ('y', 'x', 'zoom', 'ratio'):
        op.drop_column('item_images', name)
